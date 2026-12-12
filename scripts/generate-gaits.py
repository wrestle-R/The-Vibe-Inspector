"""Generate CSS keyframes from hoof and boot contact trajectories.

Each stance sweeps backward at constant speed in the actor's frame. The two
connected limb segments rotate to reach the foot trajectory. This keeps knee
and hock movement tied to the contacts and allows smooth interpolation in CSS.
"""
from collections import defaultdict
from math import acos, atan2, cos, degrees, dist, hypot, pi, radians, sin, sqrt
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SAMPLES = 48


def turn(point, angle):
    x, y = point
    return x * cos(angle) - y * sin(angle), x * sin(angle) + y * cos(angle)


def reach(hip, knee, foot, goal, bend):
    upper = hypot(knee[0] - hip[0], knee[1] - hip[1])
    lower = hypot(foot[0] - knee[0], foot[1] - knee[1])
    dx, dy = goal[0] - hip[0], goal[1] - hip[1]
    distance = min(hypot(dx, dy), upper + lower - .01)
    cosine = (distance * distance - upper * upper - lower * lower) / (2 * upper * lower)
    shin = bend * acos(max(-1, min(1, cosine)))
    thigh = atan2(dy, dx) - atan2(lower * sin(shin), upper + lower * cos(shin))
    base_thigh = atan2(knee[1] - hip[1], knee[0] - hip[0])
    base_shin = atan2(foot[1] - knee[1], foot[0] - knee[0])
    return degrees(thigh - base_thigh), degrees(shin + base_thigh - base_shin)


def number(value):
    return f'{value:.2f}'.rstrip('0').rstrip('.') if abs(value) >= .005 else '0'


def translate(x, y):
    return f'translate({number(x)}px, {number(y)}px)'


def rotate(deg):
    return f'rotate({number(deg)}deg)'


def travel(time, offset, stance, stride, lift, lift_curve=1.55):
    phase = (time - offset) % 1
    if phase <= stance:
        return stride * (phase / stance - .5), 0, 0
    swing = (phase - stance) / (1 - stance)
    ease = (1 - cos(pi * swing)) / 2
    clear = sin(pi * swing) ** lift_curve
    return stride * (.5 - ease), lift * clear, clear


MOTION_LEGS = (
    ('left', (48, 220), (49, 268), (44, 346), 0, (-10, 31), (32, 31)),
    ('right', (86, 223), (87, 265), (85, 346), .5, (-10, 31), (32, 31)),
)


def smooth_max(a, b, blend=4):
    # Round the crossover as a different foot starts to support the body.
    overlap = max(0, blend - abs(a - b))
    return max(a, b) + overlap ** 2 / (4 * blend)


def pulse(time, start, end):
    phase = (time - start) % 1 / (end - start)
    return sin(pi * phase) ** 2 if phase < 1 else 0


def smooth_step(time, start, end):
    progress = max(0, min(1, (time - start) / (end - start)))
    return progress * progress * (3 - 2 * progress)


def knight_pose(x, y, feet, torso, head, flutter):
    lean = radians(torso)
    frame = {'body': (x, y, 0), 'torso': torso, 'head': head}
    knees = []
    for (side, hip, knee, ankle, *_), (foot_x, foot_y, foot_angle) in zip(MOTION_LEGS, feet):
        target = (foot_x - x, foot_y - y)
        thigh, shin = (0, 0) if dist(ankle, target) < .001 else reach(hip, knee, ankle, target, 1)
        frame[f'{side}-thigh'] = thigh
        frame[f'{side}-shin'] = shin
        frame[f'{side}-knee'] = shin * .54
        frame[f'{side}-boot'] = foot_angle - thigh - shin
        # Measure how far each bent knee pulls the hem forward and up.
        dx, dy = knee[0] - hip[0], knee[1] - hip[1]
        kx, ky = turn((dx, dy), radians(thigh))
        knees.append((kx - dx, dy - ky))

    # Ease the cloth over the leading knee without pulling the belt away from
    # the chest. Let the free edge of the cloak follow with independent drag.
    advance = smooth_max(knees[0][0], knees[1][0], 8) - 2
    gather = max(0, knees[0][1], knees[1][1])
    belt_x, belt_y = 43 * sin(lean), 43 * (1 - cos(lean))
    frame['skirt'] = (belt_x, belt_y, torso * .38, (advance * .64 - belt_x) * .48, 1 - gather / 165)
    frame['fold'] = (knees[1][0] - knees[0][0]) * .20 + flutter * .45
    frame['cloak'] = (122 * sin(lean), 122 * (1 - cos(lean)), torso * .42 + flutter)
    return frame


def curve(time, *keys):
    """Interpolate keyed poses without stopping at each in-between pose."""
    def slope(index):
        if index == 0 or index == len(keys) - 1:
            return 0
        p, a = keys[index - 1]
        q, b = keys[index]
        r, c = keys[index + 1]
        before = (b - a) / (q - p)
        after = (c - b) / (r - q)
        return 2 * before * after / (before + after) if before * after > 0 else 0

    for i, ((start, a), (stop, b)) in enumerate(zip(keys, keys[1:])):
        if time <= stop:
            span = stop - start
            u = max(0, (time - start) / span)
            u2, u3 = u * u, u * u * u
            return ((2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * span * slope(i)
                    + (-2 * u3 + 3 * u2) * b + (u3 - u2) * span * slope(i + 1))
    return keys[-1][1]


def ankle_target(leg, advance, elevation, roll):
    _, _, _, ankle, _, heel, toe = leg
    contact, rotated = max(
        ((edge, turn(edge, radians(roll))) for edge in (heel, toe)),
        key=lambda pair: pair[1][1],
    )
    return (ankle[0] + advance + contact[0] - rotated[0],
            ankle[1] + contact[1] - rotated[1] - elevation,
            roll)


def hip_level(leg, foot, x, flex=0):
    _, hip, knee, ankle, *_ = leg
    upper = dist(hip, knee)
    lower = dist(knee, ankle)
    reach_squared = upper ** 2 + lower ** 2 + 2 * upper * lower * cos(radians(flex))
    horizontal = foot[0] - x - hip[0]
    return foot[1] - hip[1] - sqrt(max(0, reach_squared - horizontal ** 2))


def locomotion_pose(x, y, feet, torso, head, flutter):
    y = max(y, *(hip_level(leg, foot, x) for leg, foot in zip(MOTION_LEGS, feet)))
    return knight_pose(x, y, feet, torso, head, flutter)


def walking(time):
    # Contact, weight acceptance, passing, and heel rise. Each leg shares the
    # same timing, half a cycle apart, as in Quaternius's Walk_Loop reference.
    stance = .62
    x = 1.5 * sin(4 * pi * (time - .02))
    feet = []
    support = []
    for leg in MOTION_LEGS:
        side, _, _, _, offset, *_ = leg
        phase = (time - offset) % 1
        # The contact point moves with the floor. The ankle lifts and falls
        # around it as the foot rolls between heel and forefoot.
        if phase <= stance:
            step = 82 * (.5 - phase / stance)
            lift = 0
        else:
            u = (phase - stance) / (1 - stance)
            # Match floor speed at toe-off and the next heel strike.
            recover = u * u * (3 - 2 * u) - (1 - stance) / stance * u * (1 - u) * (1 - 2 * u)
            step = 82 * (recover - .5)
            lift = (11 if side == 'left' else 9) * sin(pi * u) ** 1.65
        roll = curve(phase, (0, -15), (.10, 0), (.44, 0), (stance, 28 if side == 'left' else 23),
                     (.68, 26 if side == 'left' else 18), (.79, 5), (.94, -11), (1, -15))
        foot = ankle_target(leg, step, lift, roll)
        feet.append(foot)
        # The stance knee yields at weight acceptance, extends through
        # midstance, then releases as the other heel meets the floor.
        flex = curve(phase, (0, 8), (.105, 19), (.26, 8), (.40, 5),
                     (.50, 17), (.62, 37), (.79, 58), (1, 8))
        support.append((phase, hip_level(leg, foot, x, flex)))

    (phase, lead), (_, trail) = sorted(support)
    transfer = smooth_step(phase, .43, .5)
    y = lead + (trail - lead) * transfer
    torso = 3.0 + 1.8 * cos(4 * pi * (time - .08))
    return locomotion_pose(x, y, feet, torso, -torso * .54, 2.8 + 1.7 * sin(4 * pi * time))


def strolling(time):
    # A finite walk for the landing page. These are floor positions, so the
    # planted boot stays put while the character travels across the stage.
    x = curve(time, (0, -50), (.135, -46), (.26, -34), (.47, -2),
              (.68, 31), (.81, 46), (.91, 50), (1, 50))
    feet = []
    for leg, steps in zip(MOTION_LEGS, [
        ((.30, .47, 27), (.71, .87, 50)),
        ((.10, .26, -28), (.51, .68, 50)),
    ]):
        position, lift, roll = -50, 0, 0
        for start, end, target in steps:
            if time < start - .04:
                break
            if time >= end + .055:
                position = target
                continue
            if time < start:
                roll = 14 * smooth_step(time, start - .04, start)
            elif time < end:
                u = (time - start) / (end - start)
                position += (target - position) * smooth_step(u, 0, 1)
                lift = 9 * sin(pi * u) ** 1.7
                roll = curve(u, (0, 14), (.23, 12), (.67, -1), (1, -9))
            else:
                position = target
                roll = -9 * (1 - smooth_step(time, end, end + .055))
            break
        feet.append(ankle_target(leg, position, lift, roll))

    weight = smooth_step(time, .03, .14) * (1 - smooth_step(time, .87, 1))
    torso = (3 + 1.2 * sin(4 * pi * time / .42)) * weight
    y = weight * (2 + 1.7 * cos(4 * pi * (time - .06) / .42))
    flutter = weight * (2.6 + 1.4 * sin(4 * pi * (time - .06) / .42))
    return locomotion_pose(x, y, feet, torso, -torso * .55, flutter)


def jumping(time):
    # A small, symmetric hop for the arms-folded pose: load, extend, a short
    # ballistic flight, then absorb the landing without a kick or leg scissor.
    launch, contact = .30, .69
    flight = contact - launch
    launch_speed = (11 - 4 * 36) / flight
    landing_speed = (11 + 4 * 36) / flight

    def absorb(t, start, end, a, b, va, vb):
        span = end - start
        u = max(0, min(1, (t - start) / span))
        return ((2 * u ** 3 - 3 * u ** 2 + 1) * a
                + (u ** 3 - 2 * u ** 2 + u) * span * va
                + (-2 * u ** 3 + 3 * u ** 2) * b
                + (u ** 3 - u ** 2) * span * vb)
    x = curve(time, (0, 0), (.17, -11), (launch, 0), (contact, 2), (.90, 0), (1, 0))
    if time < launch:
        drift, height = 0, 0
        # Enter the airborne arc with the upward velocity already developed
        # during push-off; do not stop at the last grounded keyframe.
        y = (curve(time, (0, 0), (.16, 14)) if time < .16 else
             absorb(time, .16, launch, 14, -8, 0, launch_speed))
    elif time <= contact:
        progress = (time - launch) / (contact - launch)
        drift = 4 * progress * (1 - progress)
        height = 36 * drift
        x = 2 * progress
        y = -8 + 11 * progress - height
    else:
        drift, height = 0, 0
        # The body keeps descending after foot contact, then the knees absorb
        # that velocity before the character rises back to standing.
        y = (absorb(time, contact, .78, 3, 15, landing_speed, 0) if time < .78 else
             curve(time, (.78, 15), (.88, 7), (1, 0)))

    roll = curve(time, (0, 0), (.24, 0), (launch, 18), (.38, 15), (.51, 8),
                 (contact, 6), (.735, 0), (1, 0))
    feet = []
    for i, leg in enumerate(MOTION_LEGS):
        pull = curve(time, (launch, 0), (.47, -6), (.57, -3), (contact, 0))
        lift = height + (4 + 2 * i) * drift ** 2
        feet.append(ankle_target(leg, pull + (1 - 2 * i) * drift, lift, roll))

    torso = curve(time, (0, 0), (.17, 10), (launch, -1), (.48, 1), (contact, 4), (.78, 9), (1, 0))
    flutter = curve(time, (0, 0), (.17, 1.5), (.32, -.5), (.55, 2), (.70, 4), (.84, -1.2), (1, 0))
    return locomotion_pose(x, y, feet, torso, -torso * .58, flutter)


def galloping(time, stride_length=56, lift_scale=1):
    angle = (
        2.8 * sin(2 * pi * (time - .09))
        + 4.5 * pulse(time, .20, .49)
        - 6.4 * pulse(time, .51, .79)
    )
    pitch = radians(angle)
    cx, cy = 137.5, 247
    # The body can rise only as far as the legs can reach, with room to bend.
    height = (
        2 + 5 * pulse(time, .08, .28) + 13 * pulse(time, .52, .77)
        - 24 * pulse(time, .28, .54) - 17 * pulse(time, .80, 1.03)
    )
    legs = [
        ('rear-far', (184, 279), (192, 321), (186, 371), .01, 42, 1),
        ('rear-near', (220, 266), (226, 321), (227, 373), .115, 48, 1),
        ('fore-far', (106, 261), (103, 319), (105, 373), .53, 59, -1),
        ('fore-near', (73, 258), (78, 319), (72, 373), .62, 64, -1),
    ]
    targets = []
    for leg, hip, knee, foot, offset, clearance, bend in legs:
        stride, lift, swing = travel(time, offset, .20, stride_length, clearance * lift_scale, 1.17)
        goal_x = foot[0] + stride - cx
        goal_y = foot[1] - lift - cy
        hip_x, hip_y = turn((hip[0] - cx, hip[1] - cy), pitch)
        length = dist(hip, knee) + dist(knee, foot) - 2
        horizontal = goal_x - hip_x
        contact_height = goal_y - hip_y - sqrt(max(0, length ** 2 - horizontal ** 2))
        height = smooth_max(height, contact_height)
        targets.append((leg, hip, knee, foot, goal_x, goal_y, bend, swing))

    frame = {'body': (0, height, angle)}
    for leg, hip, knee, foot, goal_x, goal_y, bend, swing in targets:
        local_x, local_y = turn((goal_x, goal_y - height), -pitch)
        thigh, shin = reach(hip, knee, foot, (local_x + cx, local_y + cy), bend)
        frame[f'{leg}-thigh'] = thigh
        frame[f'{leg}-shin'] = shin
        frame[f'{leg}-hoof'] = -thigh - shin - angle + 16 * swing
    return frame



def jousting(time):
    weight_shift = pulse(time, .00, .33)
    drive = smooth_step(time, .045, .26) * (1 - smooth_step(time, .70, .98))
    lower_lance = smooth_step(time, .055, .32) * (1 - smooth_step(time, .68, 1))
    cock_back = smooth_step(time, .00, .23)
    charge = smooth_step(time, .24, .74)
    brake = pulse(time, .72, .985)

    # End the shortened stride on a loaded foreleg before settling to four feet.
    stride = .58 + 1.16 * smooth_step(time, .06, .915)
    stride_frame = galloping(stride, stride_length=48, lift_scale=.76)
    _, bounce, pitch = stride_frame.pop('body')
    frame = {part: value * drive for part, value in stride_frame.items()}
    frame.update({
        'body': (
            31 * (cock_back - charge),
            bounce * drive + 6 * weight_shift + 8 * brake,
            pitch * drive - 2 * brake,
        ),
        'rider': 4 * weight_shift - 11 * lower_lance + 4 * brake,
        'lance-arm': -39 * lower_lance + 5 * brake,
        'riding-cloak': -9 * drive + 3 * brake,
        'riding-leg': -4 * lower_lance + 2 * brake,
        'riding-skirt': -2 * lower_lance + 1.2 * brake,
        'visor': 5 * lower_lance - 3 * brake,
        'muzzle': -3 * lower_lance - 3 * brake + 2 * pulse(time, .87, 1),
        'tail': -9 * drive + 5 * brake - 2 * pulse(time, .90, 1),
    })
    return frame


def transform(value, strength):
    if isinstance(value, tuple):
        x, y, angle = (component * strength for component in value[:3])
        result = translate(x, y) + ' ' + rotate(angle)
        if len(value) == 5:
            skew, scale = value[3:]
            result += f' skewX({number(skew * strength)}deg) scaleY({1 + (scale - 1) * strength:.4f})'
        return result
    return rotate(value * strength)


def animation(name, get_frame, looping):
    frames_by_joint = defaultdict(list)
    first = get_frame(0)
    for i in range(SAMPLES + 1):
        time = i / SAMPLES
        frame = first if i == SAMPLES and name != 'stroll' else get_frame(time)
        # One-shot actions ease out of the idle drawing and settle back into it.
        ramp = min(1, time / .16, (1 - time) / .16)
        strength = 1 if looping or name in ("jump", "swing", "block", "stroll") else ramp * ramp * (3 - 2 * ramp)
        for part, value in frame.items():
            frames_by_joint[part].append((time * 100, transform(value, strength)))
    variant = '[data-loop]' if looping else ':not([data-loop])'
    repetitions = 'infinite' if looping else '1'
    for part, frames in frames_by_joint.items():
        selector = '.rig-body' if part == 'body' else f'[data-part="{part}"]'
        keyframes = f'{name}-loop-{part}' if looping else f'{name}-{part}'
        animated_property = 'transform'
        yield f'.duncan-rig[data-motion="{name}"]{variant} {selector} {{ animation: {keyframes} var(--cycle) linear {repetitions}; }}'
        yield f'@keyframes {keyframes} {{'
        for percent, value in frames:
            yield f'  {percent:g}% {{ {animated_property}: {value}; }}'
        yield '}\n'


def write_gaits(filename, gaits):
    lines = ['/* Generated by scripts/generate-gaits.py. Joint pivots are in rig.css. */']
    for name, gait in gaits:
        for looping in ((False,) if name == 'stroll' else (False, True)):
            lines.extend(animation(name, gait, looping))
    (ROOT / 'extension' / filename).write_text('\n'.join(lines), encoding='utf-8')


write_gaits('rig-gaits.css', [('walk', walking), ('stroll', strolling), ('gallop', galloping), ('joust', jousting)])
write_gaits('rig-jump.css', [('jump', jumping)])

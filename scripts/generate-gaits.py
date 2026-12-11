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
    ('left', (48, 220), (49, 268), (44, 346), 0, (-14, 31), (41, 31)),
    ('right', (86, 223), (87, 265), (85, 346), .5, (-13, 31), (47, 31)),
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


def knight_pose(x, y, feet, torso, head):
    frame = {'body': (x, y, 0), 'torso': torso, 'head': head}
    for (side, hip, knee, ankle, *_), (foot_x, foot_y, foot_angle) in zip(MOTION_LEGS, feet):
        target = (foot_x - x, foot_y - y)
        thigh, shin = (0, 0) if dist(ankle, target) < .001 else reach(hip, knee, ankle, target, 1)
        frame[f'{side}-thigh'] = thigh
        frame[f'{side}-shin'] = shin
        frame[f'{side}-knee'] = shin * .54
        frame[f'{side}-boot'] = foot_angle - thigh - shin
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


SLEEVE_JOINTS = {
    'near': ('shield', (30, 96), (22, 134), (31, 159)),
    'far': ('sword', (93, 92), (109, 131), (123, 161)),
}


def sleeve_paths(side, swing=0, bend=0):
    _, shoulder, rest_elbow, rest_wrist = SLEEVE_JOINTS[side]
    upper_length = dist(shoulder, rest_elbow)
    lower_length = dist(rest_elbow, rest_wrist)
    upper = turn(((rest_elbow[0] - shoulder[0]) / upper_length,
                  (rest_elbow[1] - shoulder[1]) / upper_length), radians(swing))
    lower = turn(((rest_wrist[0] - rest_elbow[0]) / lower_length,
                  (rest_wrist[1] - rest_elbow[1]) / lower_length), radians(swing + bend))

    def point(origin, direction, along, across):
        x, y = direction
        return origin[0] + along * x - across * y, origin[1] + along * y + across * x

    elbow = point(shoulder, upper, upper_length, 0)
    wrist = point(elbow, lower, lower_length, 0)
    # Both edges pass through the elbow bisector with a shared tangent.
    mid = (upper[0] + lower[0], upper[1] + lower[1])
    length = hypot(*mid)
    middle = (mid[0] / length, mid[1] / length)

    def make_path(inset):
        top = point(shoulder, upper, -10 + inset, 0)
        tip = point(wrist, lower, 5 - inset, 0)

        def edge(sign):
            shoulder_width = sign * (11.5 - inset)
            elbow_width = sign * (8.3 - inset)
            cuff_width = sign * (6.4 - inset)
            return (
                point(top, upper, 0, shoulder_width * .76),
                point(shoulder, upper, 0, shoulder_width),
                point(shoulder, upper, 12, shoulder_width),
                point(elbow, middle, -11, elbow_width),
                point(elbow, middle, 0, elbow_width),
                point(elbow, middle, 8, elbow_width),
                point(wrist, lower, -8, cuff_width),
                point(wrist, lower, 2, cuff_width),
                point(tip, lower, 0, cuff_width * .7),
            )

        a, b = edge(1), edge(-1)
        commands = (
            ('M', (top,)), ('Q', a[:2]), ('C', a[2:5]), ('C', a[5:8]),
            ('Q', (a[8], tip)), ('Q', (b[8], b[7])),
            ('C', (b[6], b[5], b[4])), ('C', (b[3], b[2], b[1])),
            ('Q', (b[0], top)),
        )
        data = ' '.join(command + ' ' + ' '.join(number(coord) for p in points for coord in p)
                        for command, points in commands)
        return f'path("{data} Z")'

    return {f'{side}-sleeve': make_path(0), f'{side}-sleeve-fill': make_path(2.1)}


def locomotion_pose(x, y, feet, torso, head, near_arm, far_arm):
    y = max(y, *(hip_level(leg, foot, x) for leg, foot in zip(MOTION_LEGS, feet)))
    frame = knight_pose(x, y, feet, torso, head)
    frame.update({
        'far-arm': torso,
        'shield-upper': near_arm[0],
        'shield-forearm': near_arm[1],
        'near-hand': near_arm[2],
        'sword-upper': far_arm[0],
        'sword-forearm': far_arm[1],
        'far-hand': far_arm[2],
    })
    return frame


def walking_arms(phase, effort=1):
    swing = effort * cos(phase)
    follow = effort * cos(phase - .43)
    wrist = effort * sin(phase - .72)
    return (
        (17 * swing - 2 * effort, 7 * follow - 11 * effort, -7 * wrist + 2 * effort),
        (-14 * swing - effort, -7 * follow - 12 * effort, 6 * wrist + 2 * effort),
    )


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
    return locomotion_pose(x, y, feet, torso, -torso * .54, *walking_arms(2 * pi * (time - .035)))


def strolling(time):
    # A finite walk for the landing page. These are floor positions, so the
    # planted boot stays put while the character travels across the stage.
    x = curve(time, (0, -50), (.135, -45), (.26, -32), (.47, 0),
              (.65, 28), (.79, 43), (.91, 50), (1, 50))
    feet = []
    for leg, steps in zip(MOTION_LEGS, [
        ((.30, .47, 20), (.71, .87, 50)),
        ((.10, .26, -15), (.51, .68, 50)),
    ]):
        position, lift, roll = -50, 0, 0
        for start, end, target in steps:
            if time < start - .04:
                break
            if time >= end + .055:
                position = target
                continue
            if time < start:
                roll = 21 * smooth_step(time, start - .04, start)
            elif time < end:
                u = (time - start) / (end - start)
                position += (target - position) * smooth_step(u, 0, 1)
                lift = 11 * sin(pi * u) ** 1.6
                roll = curve(u, (0, 21), (.28, 16), (.65, -2), (1, -13))
            else:
                position = target
                roll = -13 * (1 - smooth_step(time, end, end + .055))
            break
        feet.append(ankle_target(leg, position, lift, roll))

    weight = smooth_step(time, .03, .14) * (1 - smooth_step(time, .87, 1))
    phase = 2 * pi * (time - .26) / .42 + pi
    torso = (3 + 1.2 * sin(4 * pi * time / .42)) * weight
    y = weight * (2 + 1.7 * cos(4 * pi * (time - .06) / .42))
    return locomotion_pose(x, y, feet, torso, -torso * .55, *walking_arms(phase, weight))


def jumping(time):
    launch, contact = .31, .75
    # The pelvis travels back in the load, the shoulders travel forward,
    # and the heel comes off the ground late in the extension.
    x = curve(time, (0, 0), (.20, -14), (launch, 1), (contact, 8), (.92, 1), (1, 0))
    if time < launch:
        drift = 0
        height = 0
        y = curve(time, (0, 0), (.17, 23), (.225, 19), (.275, 0), (launch, -20))
    elif time <= contact:
        progress = (time - launch) / (contact - launch)
        drift = 4 * progress * (1 - progress)
        height = 49 * drift
        x = 1 + 7 * progress
        y = -20 + 23 * progress - height
    else:
        drift = 0
        height = 0
        y = curve(time, (contact, 3), (.80, 23), (.87, 16), (1, 0))

    roll = curve(time, (0, 0), (.24, 0), (launch, 26), (.40, 23), (.56, 5),
                 (contact, 11), (.79, 0), (1, 0))
    feet = []
    for i, leg in enumerate(MOTION_LEGS):
        pull = curve(time, (launch, 0), (.42, -15), (.57, 1), (contact, 0))
        lift = height + (16 + 4 * i) * drift
        feet.append(ankle_target(leg, pull + (4 - 8 * i) * drift, lift, roll))

    torso = curve(time, (0, 0), (.19, 24), (launch, -4), (.51, 2), (contact, 8), (.82, 22), (1, 0))
    head = -torso * .58
    arm = curve(time, (0, 0), (.17, 30), (.255, -9), (.39, -73), (.52, -48),
                (.69, -13), (.81, 13), (1, 0))
    elbow = curve(time, (0, 0), (.19, -6), (.36, -23), (.52, -11), (.80, -14), (1, 0))
    # The far shoulder has a smaller projected backswing in the three-quarter view.
    far = curve(time, (0, 0), (.16, 13), (.24, -6), (.38, -57), (.51, -43),
                (contact, -12), (.84, -13), (1, 0))
    far_elbow = curve(time, (0, 0), (.19, -9), (.32, -20), (.44, -13), (.78, -16), (1, 0))
    wrist = curve(time, (0, 0), (.17, 7), (.35, -9), (.47, 8), (.72, 4), (.86, -5), (1, 0))
    return locomotion_pose(x, y, feet, torso, head, (arm, elbow, wrist), (far, far_elbow, wrist * .8))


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
        'lance-pauldron': -7 * lower_lance + 2 * brake,
        'visor': 5 * lower_lance - 3 * brake,
        'muzzle': -3 * lower_lance - 3 * brake + 2 * pulse(time, .87, 1),
        'tail': -9 * drive + 5 * brake - 2 * pulse(time, .90, 1),
    })
    return frame


def pose_track(time, marks):
    for (start, a), (end, b) in zip(marks, marks[1:]):
        if time <= end:
            weight = smooth_step(time, start, end)
            return tuple(before + (after - before) * weight for before, after in zip(a, b))
    return marks[-1][1]


def arm_pose(frame, side, shoulder, elbow, wrist, pose, bend):
    x, y, angle = pose
    target = (x, y)
    upper, lower = (0, 0) if target == wrist else reach(shoulder, elbow, wrist, target, bend)
    frame[f'{side}-upper'] = upper
    frame[f'{side}-forearm'] = lower
    prop = 'sword-hand' if side == 'sword' else 'shield'
    frame[prop] = angle - upper - lower


def guarding(time, swing):
    load = smooth_step(time, .02, .27) * (1 - smooth_step(time, .29, .49))
    follow = smooth_step(time, .29, .49) * (1 - smooth_step(time, .56, .96))
    raise_shield = smooth_step(time, .04, .30) * (1 - smooth_step(time, .67, .98))
    contact = pulse(time, .37, .65)
    feet = [(ankle[0], ankle[1], 0) for _, _, _, ankle, *_ in MOTION_LEGS]
    sword_ready = (123, 161, 0)
    shield_ready = (31, 159, 0)

    if swing:
        frame = knight_pose(
            -4 * load + 11 * follow, 7 * load + 10 * follow, feet,
            torso=-8 * load + 11 * follow, head=3 * load - 4 * follow,
        )
        sword_pose = pose_track(time, [
            (0, sword_ready), (.13, (122, 121, 14)), (.31, (134, 55, 39)),
            (.44, (152, 83, 64)), (.58, (154, 121, 105)), (.72, (141, 142, 89)),
            (.98, sword_ready), (1, sword_ready),
        ])
        shield_pose = (31 - 5 * load - 3 * follow, 159 - 5 * load + 2 * follow, -7 * follow)
    else:
        frame = knight_pose(
            4 * raise_shield - 10 * contact, 7 * raise_shield + 12 * contact, feet,
            torso=4 * raise_shield - 10 * contact, head=-3 * raise_shield + 5 * contact,
        )
        shield_pose = pose_track(time, [
            (0, shield_ready), (.29, (57, 117, 9)), (.40, (59, 115, 11)),
            (.50, (53, 123, 4)), (.64, (57, 118, 8)), (.98, shield_ready), (1, shield_ready),
        ])
        sword_pose = (123 + 14 * raise_shield + 4 * contact, 161 - 5 * raise_shield, 10 * raise_shield)

    arm_pose(frame, 'sword', (93, 92), (109, 131), (123, 161), sword_pose, -1)
    arm_pose(frame, 'shield', (30, 96), (22, 134), (31, 159), shield_pose, -1)
    return frame


def transform(value, strength):
    if isinstance(value, tuple):
        x, y, angle = (component * strength for component in value)
        return translate(x, y) + ' ' + rotate(angle)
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
        if name in ('walk', 'stroll', 'jump'):
            for side, (arm, *_) in SLEEVE_JOINTS.items():
                for part, path in sleeve_paths(side, frame[f'{arm}-upper'] * strength,
                                               frame[f'{arm}-forearm'] * strength).items():
                    frames_by_joint[part].append((time * 100, path))
    variant = '[data-loop]' if looping else ':not([data-loop])'
    repetitions = 'infinite' if looping else '1'
    for part, frames in frames_by_joint.items():
        selector = '.rig-body' if part == 'body' else f'[data-part="{part}"]'
        keyframes = f'{name}-loop-{part}' if looping else f'{name}-{part}'
        animated_property = 'clip-path' if '-sleeve' in part else 'transform'
        yield f'.duncan-rig[data-motion="{name}"]{variant} {selector} {{ animation: {keyframes} var(--cycle) linear {repetitions}; }}'
        yield f'@keyframes {keyframes} {{'
        for percent, value in frames:
            yield f'  {percent:g}% {{ {animated_property}: {value}; }}'
        yield '}\n'


def write_gaits(filename, gaits):
    lines = ['/* Generated by scripts/generate-gaits.py. Joint pivots are in rig.css. */']
    if filename != 'rig-guard.css':
        # The popup loads walk CSS, while the page companion loads only jump CSS.
        for side in SLEEVE_JOINTS:
            for part, path in sleeve_paths(side).items():
                lines.append(f'.duncan-rig [data-part="{part}"] {{ clip-path: {path}; }}')
    for name, gait in gaits:
        for looping in ((False,) if name == 'stroll' else (False, True)):
            lines.extend(animation(name, gait, looping))
    (ROOT / 'extension' / filename).write_text('\n'.join(lines), encoding='utf-8')


write_gaits('rig-gaits.css', [('walk', walking), ('stroll', strolling), ('gallop', galloping), ('joust', jousting)])
write_gaits('rig-jump.css', [('jump', jumping)])
write_gaits('rig-guard.css', [
    ('swing', lambda time: guarding(time, True)),
    ('block', lambda time: guarding(time, False)),
])

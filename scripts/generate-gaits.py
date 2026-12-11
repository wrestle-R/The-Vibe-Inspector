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


KNIGHT_LEGS = (
    ('left', (48, 220), (49, 268), (44, 319), 0, (-17, 58), (43, 58)),
    ('right', (86, 223), (87, 265), (86, 318), .5, (-14, 59), (48, 59)),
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


def knight_pose(x, y, angle, feet, torso=0, head=0):
    cx, cy = 68.5, 247
    pitch = radians(angle)
    frame = {'body': (x, y, angle), 'torso': torso, 'head': head}
    for (side, hip, knee, ankle, *_), (foot_x, foot_y, foot_angle) in zip(KNIGHT_LEGS, feet):
        local_x, local_y = turn((foot_x - x - cx, foot_y - y - cy), -pitch)
        target = (local_x + cx, local_y + cy)
        thigh, shin = (0, 0) if dist(ankle, target) < .001 else reach(hip, knee, ankle, target, 1)
        frame[f'{side}-thigh'] = thigh
        frame[f'{side}-shin'] = shin
        frame[f'{side}-knee'] = shin * .54
        frame[f'{side}-boot'] = foot_angle - thigh - shin - angle
    return frame


def walking(time):
    stance = .62
    x = 2.3 * sin(2 * pi * time)
    y = 1.0 + 1.7 * cos(4 * pi * (time - .065))
    feet = []
    for side, hip, knee, ankle, offset, heel, toe in KNIGHT_LEGS:
        phase = (time - offset) % 1
        step, lift, _ = travel(time, offset, stance, -52, 12, 1.8)
        # Heel contact, weight over the whole sole, and then a heel rise.
        roll = (
            -12 * (1 - smooth_step(phase, 0, .08))
            + 16 * smooth_step(phase, .46, .63)
            - 28 * smooth_step(phase, .645, .83)
        )
        # Roll around the sole's contact point so the heel and toe do not skate.
        contact, rotated = max(
            ((edge, turn(edge, radians(roll))) for edge in (heel, toe)),
            key=lambda pair: pair[1][1],
        )
        foot = (ankle[0] + step + contact[0] - rotated[0],
                ankle[1] + contact[1] - rotated[1] - lift, roll)
        feet.append(foot)
        if phase < stance:
            # A shallow knee bend follows heel contact, then the hip rises back over that foot.
            length = dist(hip, knee) + dist(knee, ankle) - .65
            horizontal = foot[0] - x - hip[0]
            support = foot[1] - hip[1] - sqrt(max(0, length ** 2 - horizontal ** 2))
            y = smooth_max(y, support + 2.2 * pulse(phase, .01, .20), blend=1.8)
    return knight_pose(x, y, 0, feet,
                       torso=3.6 * sin(2 * pi * (time - .03)),
                       head=-2.6 * sin(2 * pi * (time - .09)))


def jumping(time):
    load = pulse(time, .00, .245)
    # Begin loading the knee before sole contact, then absorb the landing.
    impact = pulse(time, .698, 1)
    progress = max(0, min(1, (time - .205) / .55))
    flight = 4 * progress * (1 - progress)
    tuck = sin(pi * progress) ** 1.55
    height = 57 * flight
    toes = 15 * pulse(time, .205, .39) + 12 * pulse(time, .53, .755)
    feet = []
    for index, (_, _, _, ankle, *_unused) in enumerate(KNIGHT_LEGS):
        # The rebound is driven by the hips; the boots stay fixed until takeoff.
        advance = (-5, -3)[index] * tuck
        lifted = (10, 15)[index] * tuck
        feet.append((ankle[0] + advance, ankle[1] - height - lifted, toes))
    return knight_pose(
        4 * flight, 12 * load - height + 16 * impact, 2 * load - 3 * flight + 3 * impact, feet,
        torso=8 * load - 2 * flight + 8 * impact, head=-4 * load - 2 * flight - 4 * impact,
    )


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
    feet = [(ankle[0], ankle[1], 0) for _, _, _, ankle, *_ in KNIGHT_LEGS]
    sword_ready = (123, 161, 0)
    shield_ready = (31, 159, 0)

    if swing:
        frame = knight_pose(
            -4 * load + 11 * follow, 7 * load + 10 * follow, 0, feet,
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
            4 * raise_shield - 10 * contact, 7 * raise_shield + 12 * contact, 0, feet,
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
        frame = first if i == SAMPLES else get_frame(time)
        # One-shot actions ease out of the idle drawing and settle back into it.
        ramp = min(1, time / .16, (1 - time) / .16)
        strength = 1 if looping or name in ("jump", "swing", "block") else ramp * ramp * (3 - 2 * ramp)
        for part, value in frame.items():
            frames_by_joint[part].append((time * 100, transform(value, strength)))
    variant = '[data-loop]' if looping else ':not([data-loop])'
    repetitions = 'infinite' if looping else '1'
    for part, frames in frames_by_joint.items():
        selector = '.rig-body' if part == 'body' else f'[data-part="{part}"]'
        keyframes = f'{name}-loop-{part}' if looping else f'{name}-{part}'
        yield f'.duncan-rig[data-motion="{name}"]{variant} {selector} {{ animation: {keyframes} var(--cycle) linear {repetitions}; }}'
        yield f'@keyframes {keyframes} {{'
        for percent, value in frames:
            yield f'  {percent:g}% {{ transform: {value}; }}'
        yield '}\n'


def write_gaits(filename, gaits):
    lines = ['/* Generated by scripts/generate-gaits.py. Joint pivots are in rig.css. */']
    for name, gait in gaits:
        for looping in (False, True):
            lines.extend(animation(name, gait, looping))
    (ROOT / 'extension' / filename).write_text('\n'.join(lines), encoding='utf-8')


write_gaits('rig-gaits.css', [('walk', walking), ('gallop', galloping), ('joust', jousting)])
write_gaits('rig-jump.css', [('jump', jumping)])
write_gaits('rig-guard.css', [
    ('swing', lambda time: guarding(time, True)),
    ('block', lambda time: guarding(time, False)),
])

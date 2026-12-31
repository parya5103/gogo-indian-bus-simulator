extends CharacterBody3D
## Lightweight deterministic bus dynamics for mobile hardware.
## The controller uses a longitudinal drivetrain model and lateral tyre grip;
## detailed wheel/suspension visuals are driven separately by the root scene.

const MAX_FORWARD_SPEED := 31.0
const MAX_REVERSE_SPEED := 5.5
const ENGINE_IDLE_RPM := 650.0
const ENGINE_REDLINE_RPM := 2400.0
const FINAL_DRIVE := 5.2
const GEAR_RATIOS := [5.8, 3.2, 2.1, 1.45, 1.0, 0.78]
const ENGINE_BRAKE := 0.72
const SERVICE_BRAKE := 10.5
const HANDBRAKE_DECEL := 5.0
const ROLLING_RESISTANCE := 0.16
const AERO_DRAG := 0.006
const MAX_STEER_LOW_SPEED := 0.52
const MAX_STEER_HIGH_SPEED := 0.16
const STEER_RESPONSE := 1.65
const LATERAL_GRIP := 5.8
const GRAVITY := 18.0

var current_gear := "D1"
var transmission_mode := "automatic"
var clutch_input := 0.0
var gear_index := 0
var engine_rpm := ENGINE_IDLE_RPM
var throttle_input := 0.0
var brake_input := 0.0
var handbrake_input := 0.0
var steering_input := 0.0
var steering_angle := 0.0
var longitudinal_speed := 0.0
var fuel_litres := 260.0
var engine_load := 0.0
var _shift_cooldown := 0.0
var _reverse_selected := false

func set_drive_input(throttle: float, brake: float, steering: float, handbrake: float = 0.0) -> void:
	throttle_input = clampf(throttle, 0.0, 1.0)
	brake_input = clampf(brake, 0.0, 1.0)
	steering_input = clampf(steering, -1.0, 1.0)
	handbrake_input = clampf(handbrake, 0.0, 1.0)

func physics_step(delta: float) -> void:
	var dt := minf(delta, 0.05)
	_shift_cooldown = maxf(0.0, _shift_cooldown - dt)
	var forward := -global_transform.basis.z
	var right := global_transform.basis.x
	var forward_speed := Vector2(velocity.x, velocity.z).dot(Vector2(forward.x, forward.z))
	longitudinal_speed = forward_speed

	var ratio: float = GEAR_RATIOS[gear_index]
	var wheel_rpm := absf(longitudinal_speed) * 60.0 / (TAU * 0.52)
	var target_rpm := maxf(ENGINE_IDLE_RPM, wheel_rpm * ratio * FINAL_DRIVE)
	if clutch_input >= 0.5:
		target_rpm = ENGINE_IDLE_RPM + throttle_input * (ENGINE_REDLINE_RPM - ENGINE_IDLE_RPM) * 0.75
	engine_rpm = move_toward(engine_rpm, clampf(target_rpm + throttle_input * 360.0, ENGINE_IDLE_RPM, ENGINE_REDLINE_RPM), 1800.0 * dt)
	engine_load = throttle_input * _torque_factor(engine_rpm)

	var drive_force := 0.0
	if clutch_input < 0.5:
		if _reverse_selected:
			drive_force = -engine_load * 1.55
		else:
			drive_force = engine_load * 3.1 * ratio / GEAR_RATIOS[0]

	var resistance := ROLLING_RESISTANCE + AERO_DRAG * longitudinal_speed * longitudinal_speed
	var braking := SERVICE_BRAKE * brake_input + HANDBRAKE_DECEL * handbrake_input
	if braking > 0.0:
		longitudinal_speed = move_toward(longitudinal_speed, 0.0, braking * dt)
	elif throttle_input <= 0.01:
		# Coasting must settle at zero instead of crossing it and oscillating
		# between tiny forward/reverse velocities on alternate physics frames.
		longitudinal_speed = move_toward(longitudinal_speed, 0.0, (ENGINE_BRAKE + resistance) * dt)
	else:
		drive_force -= signf(longitudinal_speed) * resistance
		longitudinal_speed += drive_force * dt

	longitudinal_speed = clampf(longitudinal_speed, -MAX_REVERSE_SPEED, MAX_FORWARD_SPEED)
	if _reverse_selected:
		current_gear = "R"
	elif longitudinal_speed > 0.3:
		if transmission_mode == "automatic":
			_auto_shift()
		else:
			current_gear = "D%d" % (gear_index + 1)
	else:
		if absf(longitudinal_speed) <= 0.3 and throttle_input < 0.05:
			gear_index = 0
		current_gear = "N" if throttle_input < 0.05 else "D%d" % (gear_index + 1)

	var speed_ratio := clampf(absf(longitudinal_speed) / MAX_FORWARD_SPEED, 0.0, 1.0)
	var max_angle := lerpf(MAX_STEER_LOW_SPEED, MAX_STEER_HIGH_SPEED, speed_ratio)
	steering_angle = move_toward(steering_angle, steering_input * max_angle, STEER_RESPONSE * dt)
	var yaw_rate := steering_angle * clampf(absf(longitudinal_speed) / 4.0, 0.0, 1.0)
	rotate_y(-yaw_rate * signf(longitudinal_speed) * dt)

	forward = -global_transform.basis.z
	right = global_transform.basis.x
	var planar_velocity := Vector3(velocity.x, 0.0, velocity.z)
	var lateral_speed := planar_velocity.dot(right)
	var lateral_retention := 1.0 - clampf(LATERAL_GRIP * dt, 0.0, 1.0)
	var target_planar := forward * longitudinal_speed + right * lateral_speed * lateral_retention
	velocity.x = target_planar.x
	velocity.z = target_planar.z
	velocity.y -= GRAVITY * dt
	move_and_slide()
	if is_on_floor() and velocity.y < 0.0:
		velocity.y = 0.0
	fuel_litres = maxf(0.0, fuel_litres - (0.000018 + throttle_input * 0.00012) * dt * 60.0)

func set_transmission_mode(mode: String) -> void:
	if mode != "automatic" and mode != "manual":
		return
	transmission_mode = mode
	current_gear = "R" if _reverse_selected else ("D%d" % (gear_index + 1))

func set_clutch_input(value: float) -> void:
	clutch_input = clampf(value, 0.0, 1.0)

func shift_up() -> bool:
	if transmission_mode != "manual" or clutch_input < 0.5 or gear_index >= GEAR_RATIOS.size() - 1:
		return false
	gear_index += 1
	current_gear = "D%d" % (gear_index + 1)
	return true

func shift_down() -> bool:
	if transmission_mode != "manual" or clutch_input < 0.5 or gear_index <= 0:
		return false
	gear_index -= 1
	current_gear = "D%d" % (gear_index + 1)
	return true

func _torque_factor(rpm: float) -> float:
	var normalized := clampf((rpm - ENGINE_IDLE_RPM) / (ENGINE_REDLINE_RPM - ENGINE_IDLE_RPM), 0.0, 1.0)
	return 0.72 + 0.28 * sin(normalized * PI)

func _auto_shift() -> void:
	if _shift_cooldown > 0.0:
		return
	if engine_rpm > 2180.0 and gear_index < GEAR_RATIOS.size() - 1:
		gear_index += 1
		_shift_cooldown = 0.7
	elif engine_rpm < 1050.0 and gear_index > 0:
		gear_index -= 1
		_shift_cooldown = 0.7
	current_gear = "D%d" % (gear_index + 1)

func set_reverse(enabled: bool) -> void:
	if enabled and absf(longitudinal_speed) < 0.8:
		_reverse_selected = true
	elif not enabled:
		_reverse_selected = false

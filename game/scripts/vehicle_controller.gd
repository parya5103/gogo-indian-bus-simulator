extends CharacterBody3D

const MAX_FORWARD_SPEED := 24.0
const MAX_REVERSE_SPEED := 6.0
const ENGINE_ACCELERATION := 2.1
const BRAKE_DECELERATION := 8.5
const ROLLING_DRAG := 0.42
const STEERING_RATE := 1.8
const MAX_STEERING_ANGLE := 0.48

var current_gear := "D"
var throttle_input := 0.0
var brake_input := 0.0
var steering_input := 0.0
var steering_angle := 0.0
var longitudinal_speed := 0.0

func set_drive_input(throttle: float, brake: float, steering: float) -> void:
	throttle_input = clampf(throttle, 0.0, 1.0)
	brake_input = clampf(brake, 0.0, 1.0)
	steering_input = clampf(steering, -1.0, 1.0)

func physics_step(delta: float) -> void:
	var dt := minf(delta, 0.05)
	if current_gear == "D" and longitudinal_speed >= 0.0:
		longitudinal_speed += throttle_input * ENGINE_ACCELERATION * dt
	elif current_gear == "R" and longitudinal_speed <= 0.0:
		longitudinal_speed -= throttle_input * ENGINE_ACCELERATION * 0.7 * dt

	if brake_input > 0.0:
		longitudinal_speed = move_toward(longitudinal_speed, 0.0, BRAKE_DECELERATION * brake_input * dt)
	elif throttle_input <= 0.0:
		longitudinal_speed = move_toward(longitudinal_speed, 0.0, ROLLING_DRAG * dt)

	longitudinal_speed = clampf(longitudinal_speed, -MAX_REVERSE_SPEED, MAX_FORWARD_SPEED)
	var speed_ratio := clampf(absf(longitudinal_speed) / MAX_FORWARD_SPEED, 0.0, 1.0)
	var steering_limit := lerpf(MAX_STEERING_ANGLE, MAX_STEERING_ANGLE * 0.35, speed_ratio)
	steering_angle = move_toward(steering_angle, steering_input * steering_limit, STEERING_RATE * dt)

	var direction := -global_transform.basis.z
	var turn_rate := steering_angle * clampf(absf(longitudinal_speed) / 5.0, 0.0, 1.0)
	rotate_y(-turn_rate * signf(longitudinal_speed) * dt)
	velocity.x = -global_transform.basis.z.x * longitudinal_speed
	velocity.z = -global_transform.basis.z.z * longitudinal_speed
	velocity.y -= 18.0 * dt
	move_and_slide()
	if is_on_floor() and velocity.y < 0.0:
		velocity.y = 0.0

func set_reverse(enabled: bool) -> void:
	current_gear = "R" if enabled else "D"

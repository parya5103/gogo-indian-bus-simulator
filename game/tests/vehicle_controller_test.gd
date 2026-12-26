extends SceneTree

const VehicleController = preload("res://scripts/vehicle_controller.gd")

func _initialize() -> void:
	call_deferred("_run_tests")

func _run_tests() -> void:
	var bus := CharacterBody3D.new()
	bus.set_script(VehicleController)
	root.add_child(bus)
	await process_frame

	# Reverse must generate negative longitudinal speed from a standstill.
	bus.set_reverse(true)
	bus.set_drive_input(1.0, 0.0, 0.0)
	for _i in range(90):
		bus.physics_step(1.0 / 60.0)
	assert(bus.longitudinal_speed < -0.5, "Reverse must move the bus backward from rest")
	assert(bus.current_gear == "R", "Reverse selection must remain visible in the HUD")

	# Service brake must reduce speed without crossing through zero.
	bus.set_reverse(false)
	bus.set_drive_input(0.0, 1.0, 0.0)
	for _i in range(120):
		bus.physics_step(1.0 / 60.0)
	assert(absf(bus.longitudinal_speed) < 0.05, "Service brake must stop the bus")

	# A handbrake input must be accepted and hold a stopped bus.
	bus.set_drive_input(0.0, 0.0, 0.0, 1.0)
	for _i in range(30):
		bus.physics_step(1.0 / 60.0)
	assert(absf(bus.longitudinal_speed) < 0.05, "Handbrake must hold the bus at rest")

	# Coasting from forward speed must settle at zero without sign oscillation.
	bus.longitudinal_speed = 6.0
	bus.velocity = -bus.global_transform.basis.z * 6.0
	bus.set_drive_input(0.0, 0.0, 0.0, 0.0)
	for _i in range(600):
		bus.physics_step(1.0 / 60.0)
	assert(bus.longitudinal_speed >= -0.001, "Coasting must not reverse the bus")
	assert(absf(bus.longitudinal_speed) < 0.05, "Coasting must settle at rest")

	print("PASS: reverse, service brake, handbrake and coast-stop tests")
	quit(0)

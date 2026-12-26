extends SceneTree

const VehicleController = preload("res://scripts/vehicle_controller.gd")

func _initialize() -> void:
	call_deferred("_run_tests")

func _run_tests() -> void:
	var bus := CharacterBody3D.new()
	bus.set_script(VehicleController)
	root.add_child(bus)
	await process_frame

	# Inspect the licensed Indian hero coach in CI before using it as the player mesh.
	var coach_scene := load("res://assets/vehicles/indian_tourist_bus.glb") as PackedScene
	assert(coach_scene != null, "Indian tourist bus GLB must import as a PackedScene")
	var coach := coach_scene.instantiate() as Node3D
	var inspection_root := Node3D.new()
	root.add_child(inspection_root)
	inspection_root.add_child(coach)
	await process_frame
	var meshes := coach.find_children("*", "MeshInstance3D", true, false)
	assert(not meshes.is_empty(), "Indian tourist bus must contain renderable meshes")
	var bounds := AABB()
	var has_bounds := false
	for mesh_node in meshes:
		var mesh_instance := mesh_node as MeshInstance3D
		var local_transform: Transform3D = coach.global_transform.affine_inverse() * mesh_instance.global_transform
		var mesh_bounds: AABB = mesh_instance.get_aabb() * local_transform
		if not has_bounds:
			bounds = mesh_bounds
			has_bounds = true
		else:
			bounds = bounds.merge(mesh_bounds)
	print("INDIAN_COACH_AABB size=", bounds.size, " center=", bounds.get_center())
	inspection_root.queue_free()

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

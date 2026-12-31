extends SceneTree

const VehicleController = preload("res://scripts/vehicle_controller.gd")

func _initialize() -> void:
	call_deferred("_run_tests")

func _check(condition: bool, message: String) -> bool:
	if condition:
		return true
	push_error("TEST_FAIL: " + message)
	quit(1)
	return false

func _run_tests() -> void:
	var bus := CharacterBody3D.new()
	bus.set_script(VehicleController)
	root.add_child(bus)
	await process_frame

	# Every bundled GLB must import into a renderable Godot scene. A successful APK export
	# alone is not sufficient: Godot can otherwise skip unsupported GLBs and ship missing models.
	var required_assets := [
		"res://assets/vehicles/indian_tourist_bus.glb",
		"res://assets/vehicles/indian_state_transport_bus.glb",
		"res://assets/vehicles/indian_auto_rickshaw.glb",
		"res://assets/vehicles/indian_decorated_truck.glb",
		"res://assets/environment/indian_bus_stand.glb",
		"res://assets/environment/highway_truck_stop.glb",
		"res://assets/environment/indian_village_house.glb",
		"res://assets/environment/indian_village_scene.glb",
		"res://assets/props/fuel_pump_modern.glb",
		"res://assets/props/traffic_cone.glb",
		"res://assets/props/traffic_barrier_2m.glb",
		"res://assets/props/tyre_prop.glb"
	]
	for asset_path in required_assets:
		var packed := load(asset_path) as PackedScene
		assert(packed != null, "Required GLB failed to import: " + asset_path)
		var instance := packed.instantiate()
		var mesh_nodes: Array[Node] = []
		if instance is MeshInstance3D:
			mesh_nodes.append(instance)
		mesh_nodes.append_array(instance.find_children("*", "MeshInstance3D", true, false))
		var has_valid_mesh := false
		for mesh_node in mesh_nodes:
			var mesh_instance := mesh_node as MeshInstance3D
			if mesh_instance.mesh == null:
				continue
			var bounds := mesh_instance.get_aabb()
			if bounds.size.length() > 0.01 and bounds.size.is_finite():
				has_valid_mesh = true
				break
		if not _check(has_valid_mesh, "Required GLB has no non-empty renderable mesh: " + asset_path):
			return
		instance.free()
		print("ASSET_IMPORT_PASS ", asset_path)

	# Reverse must generate negative longitudinal speed from a standstill.
	bus.set_reverse(true)
	bus.set_drive_input(1.0, 0.0, 0.0)
	for _i in range(90):
		bus.physics_step(1.0 / 60.0)
	if not _check(bus.longitudinal_speed < -0.5, "Reverse must move the bus backward from rest"):
		return
	if not _check(bus.current_gear == "R", "Reverse selection must remain visible in the HUD"):
		return

	# Service brake must reduce speed without crossing through zero.
	bus.set_reverse(false)
	bus.set_drive_input(0.0, 1.0, 0.0)
	for _i in range(120):
		bus.physics_step(1.0 / 60.0)
	if not _check(absf(bus.longitudinal_speed) < 0.05, "Service brake must stop the bus"):
		return

	# Handbrake must decelerate a moving bus, not merely hold one already stopped.
	bus.longitudinal_speed = 8.0
	bus.velocity = -bus.global_transform.basis.z * 8.0
	bus.set_drive_input(0.0, 0.0, 0.0, 1.0)
	for _i in range(30):
		bus.physics_step(1.0 / 60.0)
	if not _check(bus.longitudinal_speed < 5.6, "Handbrake must decelerate a moving bus"):
		return
	if not _check(bus.longitudinal_speed > 0.0, "Handbrake test must retain positive speed before stopping"):
		return

	# Coasting from forward speed must settle at zero without sign oscillation.
	bus.longitudinal_speed = 6.0
	bus.velocity = -bus.global_transform.basis.z * 6.0
	bus.set_drive_input(0.0, 0.0, 0.0, 0.0)
	for _i in range(600):
		bus.physics_step(1.0 / 60.0)
	if not _check(bus.longitudinal_speed >= -0.001, "Coasting must not reverse the bus"):
		return
	if not _check(absf(bus.longitudinal_speed) < 0.05, "Coasting must settle at rest"):
		return

	# Manual transmission must require clutch input to shift and must not auto-shift.
	bus.set_drive_input(0.0, 0.0, 0.0)
	bus.set_reverse(false)
	bus.set_transmission_mode("manual")
	bus.set_clutch_input(1.0)
	if not _check(bus.shift_up(), "Manual upshift must succeed with clutch depressed"):
		return
	if not _check(bus.gear_index == 1 and bus.current_gear == "D2", "Manual upshift must select second gear"):
		return
	bus.set_clutch_input(0.0)
	if not _check(not bus.shift_up(), "Manual upshift must be rejected when clutch is released"):
		return
	bus.set_drive_input(1.0, 0.0, 0.0)
	for _i in range(180):
		bus.physics_step(1.0 / 60.0)
	if not _check(bus.gear_index == 1, "Manual transmission must not change gear automatically"):
		return
	bus.set_clutch_input(1.0)
	if not _check(bus.shift_down(), "Manual downshift must succeed with clutch depressed"):
		return
	if not _check(bus.gear_index == 0, "Manual downshift must return to first gear"):
		return
	bus.set_transmission_mode("automatic")
	if not _check(bus.transmission_mode == "automatic", "Automatic mode must be selectable again"):
		return

	print("PASS: reverse, service brake, handbrake and coast-stop tests")
	quit(0)

extends Node3D

const BusController = preload("res://scripts/vehicle_controller.gd")
const HighwayEnvironment = preload("res://scripts/highway_environment.gd")

var bus: CharacterBody3D
var camera: Camera3D
var speed_label: Label
var gear_label: Label
var engine_label: Label
var fuel_label: Label
var camera_mode := 0
var steering_wheel_node: MeshInstance3D
var wheel_nodes: Array[MeshInstance3D] = []
var headlight_nodes: Array[SpotLight3D] = []
var indicator_nodes: Array[OmniLight3D] = []
var headlights_enabled := false
var hazards_enabled := false
var throttle_pressed := false
var brake_pressed := false
var steer_left_pressed := false
var steer_right_pressed := false
var speed_kmh := 0.0
var active_touches: Dictionary = {}

func _ready() -> void:
	HighwayEnvironment.build(self)
	_build_bus()
	_build_bus_details()
	_build_cockpit()
	_build_world_assets()
	_build_camera()
	_build_hud()
	_build_touch_controls()
	get_tree().paused = false

func _build_world() -> void:
	var world_environment := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_material := ProceduralSkyMaterial.new()
	sky_material.sky_top_color = Color(0.18, 0.38, 0.62)
	sky_material.sky_horizon_color = Color(0.68, 0.78, 0.84)
	sky.sky_material = sky_material
	environment.sky = sky
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(0.72, 0.76, 0.82)
	environment.ambient_light_energy = 0.7
	world_environment.environment = environment
	add_child(world_environment)

	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48.0, -28.0, 0.0)
	sun.light_energy = 1.15
	sun.shadow_enabled = true
	add_child(sun)

	var ground := StaticBody3D.new()
	ground.name = "Ground"
	var ground_mesh := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(500.0, 500.0)
	ground_mesh.mesh = plane
	var ground_material := StandardMaterial3D.new()
	ground_material.albedo_color = Color(0.20, 0.34, 0.18)
	ground_material.roughness = 1.0
	ground_mesh.material_override = ground_material
	ground.add_child(ground_mesh)
	var ground_collision := CollisionShape3D.new()
	var ground_shape := BoxShape3D.new()
	ground_shape.size = Vector3(500.0, 0.2, 500.0)
	ground_collision.shape = ground_shape
	ground_collision.position.y = -0.12
	ground.add_child(ground_collision)
	add_child(ground)

	var road := MeshInstance3D.new()
	var road_mesh := BoxMesh.new()
	road_mesh.size = Vector3(12.0, 0.08, 240.0)
	road.mesh = road_mesh
	var road_material := StandardMaterial3D.new()
	road_material.albedo_color = Color(0.12, 0.13, 0.14)
	road_material.roughness = 0.95
	road.material_override = road_material
	road.position = Vector3(0.0, 0.02, -80.0)
	add_child(road)

	for z in range(-195, 40, 12):
		var marker := MeshInstance3D.new()
		var marker_mesh := BoxMesh.new()
		marker_mesh.size = Vector3(0.18, 0.035, 5.0)
		marker.mesh = marker_mesh
		var marker_material := StandardMaterial3D.new()
		marker_material.albedo_color = Color(0.92, 0.88, 0.66)
		marker.material_override = marker_material
		marker.position = Vector3(0.0, 0.09, float(z))
		add_child(marker)

func _build_bus() -> void:
	bus = CharacterBody3D.new()
	bus.name = "PlayerBus"
	bus.position = Vector3(0.0, 0.0, 0.0)
	bus.set_script(BusController)
	var body := MeshInstance3D.new()
	var body_mesh := BoxMesh.new()
	body_mesh.size = Vector3(2.5, 2.5, 8.2)
	body.mesh = body_mesh
	var body_material := StandardMaterial3D.new()
	body_material.albedo_color = Color(0.78, 0.12, 0.08)
	body_material.metallic = 0.18
	body_material.roughness = 0.42
	body.material_override = body_material
	body.position.y = 1.55
	bus.add_child(body)

	var upper := MeshInstance3D.new()
	var upper_mesh := BoxMesh.new()
	upper_mesh.size = Vector3(2.34, 1.15, 5.8)
	upper.mesh = upper_mesh
	var glass_material := StandardMaterial3D.new()
	glass_material.albedo_color = Color(0.10, 0.23, 0.31, 0.82)
	glass_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	glass_material.metallic = 0.25
	upper.material_override = glass_material
	upper.position = Vector3(0.0, 3.25, -0.25)
	bus.add_child(upper)

	var bumper := MeshInstance3D.new()
	var bumper_mesh := BoxMesh.new()
	bumper_mesh.size = Vector3(2.55, 0.28, 0.22)
	bumper.mesh = bumper_mesh
	var bumper_material := StandardMaterial3D.new()
	bumper_material.albedo_color = Color(0.12, 0.13, 0.14)
	bumper.material_override = bumper_material
	bumper.position = Vector3(0.0, 0.48, -4.12)
	bus.add_child(bumper)

	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(2.5, 3.5, 8.2)
	collision.shape = shape
	collision.position.y = 1.8
	bus.add_child(collision)
	add_child(bus)


func _build_bus_details() -> void:
	# Axle and wheel set: four large commercial-bus tyres with metallic hubs.
	for axle_z in [-2.65, 2.55]:
		for side in [-1.0, 1.0]:
			var tyre := MeshInstance3D.new()
			var tyre_mesh := CylinderMesh.new()
			tyre_mesh.top_radius = 0.66
			tyre_mesh.bottom_radius = 0.66
			tyre_mesh.height = 0.34
			tyre_mesh.radial_segments = 20
			tyre.mesh = tyre_mesh
			var rubber := StandardMaterial3D.new()
			rubber.albedo_color = Color(0.035, 0.04, 0.045)
			rubber.roughness = 0.96
			tyre.material_override = rubber
			tyre.rotation.z = PI * 0.5
			tyre.position = Vector3(side * 1.28, 0.72, axle_z)
			bus.add_child(tyre)
			wheel_nodes.append(tyre)
			var hub := MeshInstance3D.new()
			var hub_mesh := CylinderMesh.new()
			hub_mesh.top_radius = 0.31
			hub_mesh.bottom_radius = 0.31
			hub_mesh.height = 0.36
			hub_mesh.radial_segments = 16
			hub.mesh = hub_mesh
			var metal := StandardMaterial3D.new()
			metal.albedo_color = Color(0.62, 0.65, 0.68)
			metal.metallic = 0.82
			metal.roughness = 0.28
			hub.material_override = metal
			hub.rotation.z = PI * 0.5
			hub.position = tyre.position
			bus.add_child(hub)

	# Front fascia, grille, headlamps and route-board panel.
	_add_bus_box(Vector3(1.95, 0.34, 0.10), Vector3(0.0, 1.02, -4.17), Color(0.78, 0.78, 0.72))
	_add_bus_box(Vector3(1.52, 0.34, 0.06), Vector3(0.0, 1.63, -4.17), Color(0.08, 0.10, 0.12))
	_add_bus_box(Vector3(1.62, 0.24, 0.07), Vector3(0.0, 3.95, -3.18), Color(0.94, 0.76, 0.22))
	for side in [-1.0, 1.0]:
		_add_bus_box(Vector3(0.42, 0.28, 0.12), Vector3(side * 0.88, 1.28, -4.18), Color(0.94, 0.91, 0.72))
		_add_bus_box(Vector3(0.14, 0.16, 0.14), Vector3(side * 1.16, 0.92, -4.18), Color(0.82, 0.12, 0.04))
		_add_bus_box(Vector3(0.12, 0.18, 0.38), Vector3(side * 1.35, 2.42, -1.0), Color(0.025, 0.03, 0.035))
		var headlight := SpotLight3D.new()
		headlight.name = "Headlight_%s" % str(side)
		headlight.position = Vector3(side * 0.88, 1.28, -4.22)
		headlight.spot_range = 48.0
		headlight.spot_angle = 28.0
		headlight.light_energy = 3.2
		headlight.light_color = Color(1.0, 0.91, 0.72)
		headlight.visible = false
		bus.add_child(headlight)
		headlight_nodes.append(headlight)
		var front_indicator := OmniLight3D.new()
		front_indicator.position = Vector3(side * 1.02, 1.28, -4.24)
		front_indicator.light_color = Color(1.0, 0.42, 0.06)
		front_indicator.light_energy = 1.8
		front_indicator.omni_range = 3.0
		front_indicator.visible = false
		bus.add_child(front_indicator)
		indicator_nodes.append(front_indicator)
		var rear_indicator := OmniLight3D.new()
		rear_indicator.position = Vector3(side * 1.02, 1.28, 4.22)
		rear_indicator.light_color = Color(1.0, 0.42, 0.06)
		rear_indicator.light_energy = 1.8
		rear_indicator.omni_range = 3.0
		rear_indicator.visible = false
		bus.add_child(rear_indicator)
		indicator_nodes.append(rear_indicator)
	# Roof-mounted HVAC pod, luggage bay seams and rear safety lighting.
	_add_bus_box(Vector3(1.55, 0.28, 2.25), Vector3(0.0, 4.18, 0.75), Color(0.72, 0.74, 0.75))
	_add_bus_box(Vector3(1.45, 0.08, 1.95), Vector3(0.0, 4.34, 0.75), Color(0.22, 0.24, 0.25))
	for side in [-1.0, 1.0]:
		for z in [-1.75, 0.15, 2.05]:
			_add_bus_box(Vector3(0.025, 0.48, 1.55), Vector3(side * 1.258, 0.88, z), Color(0.55, 0.075, 0.045))
		_add_bus_box(Vector3(0.08, 0.72, 0.10), Vector3(side * 1.29, 2.65, 1.72), Color(0.12, 0.13, 0.14))
		_add_bus_box(Vector3(0.10, 0.72, 0.72), Vector3(side * 1.30, 2.65, 1.25), Color(0.16, 0.19, 0.21))
	for side in [-1.0, 1.0]:
		_add_bus_box(Vector3(0.42, 0.62, 0.10), Vector3(side * 0.82, 1.30, 4.17), Color(0.78, 0.08, 0.035))
		_add_bus_box(Vector3(0.42, 0.18, 0.10), Vector3(side * 0.82, 0.82, 4.17), Color(0.92, 0.78, 0.20))
	var route_text := Label3D.new()
	route_text.text = "INDORE  •  BHOPAL"
	route_text.font_size = 32
	route_text.pixel_size = 0.004
	route_text.modulate = Color(0.08, 0.07, 0.025)
	route_text.position = Vector3(0.0, 3.95, -4.225)
	route_text.rotation.y = PI
	bus.add_child(route_text)
	# Indian intercity livery stripe and side window pillars.
	for side in [-1.0, 1.0]:
		_add_bus_box(Vector3(0.035, 0.18, 7.45), Vector3(side * 1.255, 1.35, 0.0), Color(0.96, 0.72, 0.12))
		for z in [-2.2, -0.8, 0.6, 2.0]:
			_add_bus_box(Vector3(0.04, 1.0, 0.07), Vector3(side * 1.19, 3.18, z), Color(0.18, 0.20, 0.22))

func _add_bus_box(size: Vector3, local_position: Vector3, color: Color) -> void:
	var part := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	part.mesh = mesh
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.metallic = 0.18
	material.roughness = 0.42
	part.material_override = material
	part.position = local_position
	bus.add_child(part)

func _build_cockpit() -> void:
	# Driver cabin: dashboard, steering wheel, driver's seat and passenger rows.
	_add_bus_box(Vector3(2.05, 0.28, 1.05), Vector3(0.0, 2.15, -2.95), Color(0.075, 0.085, 0.095))
	_add_bus_box(Vector3(1.92, 0.12, 0.22), Vector3(0.0, 2.28, -3.52), Color(0.16, 0.17, 0.18))
	_add_bus_box(Vector3(0.78, 0.22, 0.16), Vector3(0.0, 2.0, -3.48), Color(0.12, 0.13, 0.14))
	steering_wheel_node = MeshInstance3D.new()
	var steering_wheel := steering_wheel_node
	var wheel_mesh := TorusMesh.new()
	wheel_mesh.inner_radius = 0.29
	wheel_mesh.outer_radius = 0.34
	wheel_mesh.rings = 12
	wheel_mesh.ring_segments = 24
	steering_wheel.mesh = wheel_mesh
	steering_wheel.rotation.x = deg_to_rad(68.0)
	steering_wheel.position = Vector3(-0.58, 2.05, -3.35)
	var wheel_material := StandardMaterial3D.new()
	wheel_material.albedo_color = Color(0.045, 0.05, 0.055)
	steering_wheel.material_override = wheel_material
	bus.add_child(steering_wheel)
	_add_bus_box(Vector3(0.72, 0.95, 0.72), Vector3(-0.58, 1.65, -2.25), Color(0.12, 0.14, 0.16))
	_add_bus_box(Vector3(0.78, 0.18, 0.78), Vector3(-0.58, 1.18, -2.25), Color(0.10, 0.11, 0.12))
	# Passenger seat silhouettes make the cabin read as a coach, not a box.
	for row in range(5):
		for side in [-0.55, 0.55]:
			var z := -0.45 + float(row) * 1.05
			_add_bus_box(Vector3(0.68, 0.78, 0.22), Vector3(side, 2.0, z), Color(0.16, 0.20, 0.23))
			_add_bus_box(Vector3(0.68, 0.16, 0.62), Vector3(side, 1.55, z + 0.20), Color(0.20, 0.24, 0.27))
	# Exterior mirrors on long arms, both sides.
	for side in [-1.0, 1.0]:
		_add_bus_box(Vector3(0.10, 0.10, 0.72), Vector3(side * 1.48, 3.12, -3.45), Color(0.08, 0.09, 0.10))
		_add_bus_box(Vector3(0.16, 0.42, 0.12), Vector3(side * 1.54, 3.12, -3.82), Color(0.06, 0.07, 0.08))
	# Windshield pillars and a distinct front glass panel.
	for side in [-1.0, 1.0]:
		_add_bus_box(Vector3(0.09, 1.18, 0.12), Vector3(side * 1.08, 3.22, -4.08), Color(0.16, 0.17, 0.18))
	_add_bus_box(Vector3(1.98, 0.10, 0.10), Vector3(0.0, 3.82, -4.08), Color(0.16, 0.17, 0.18))
	var windshield := MeshInstance3D.new()
	var glass := BoxMesh.new()
	glass.size = Vector3(1.98, 0.92, 0.025)
	windshield.mesh = glass
	windshield.position = Vector3(0.0, 3.28, -4.055)
	var glass_mat := StandardMaterial3D.new()
	glass_mat.albedo_color = Color(0.20, 0.36, 0.43, 0.38)
	glass_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	glass_mat.roughness = 0.12
	windshield.material_override = glass_mat
	bus.add_child(windshield)

func _build_world_assets() -> void:
	# Locally bundled CC0 service-station and roadside props. No runtime downloads.
	_spawn_glb("res://assets/props/fuel_pump_modern.glb", Vector3(9.0, 0.0, -25.0), Vector3.ONE)
	_spawn_glb("res://assets/props/fuel_pump_modern.glb", Vector3(11.2, 0.0, -25.0), Vector3.ONE)
	_spawn_glb("res://assets/props/traffic_cone.glb", Vector3(8.2, 0.0, -22.0), Vector3.ONE)
	_spawn_glb("res://assets/props/traffic_cone.glb", Vector3(12.2, 0.0, -22.0), Vector3.ONE)
	_spawn_glb("res://assets/props/traffic_barrier_2m.glb", Vector3(10.2, 0.0, -19.5), Vector3.ONE)
	_spawn_glb("res://assets/props/tyre_prop.glb", Vector3(13.0, 0.0, -24.0), Vector3.ONE)
	# Indian transit and village environment models are fetched by the Android CI
	# asset step and packed into the APK; there is no runtime network dependency.
	_spawn_glb("res://assets/environment/indian_bus_stand.glb", Vector3(8.5, 0.0, -42.0), Vector3(3.0, 3.0, 3.0))
	_spawn_glb("res://assets/environment/highway_truck_stop.glb", Vector3(15.0, 0.0, -58.0), Vector3(5.0, 5.0, 5.0))
	_spawn_glb("res://assets/environment/indian_village_house.glb", Vector3(-15.0, 0.0, -48.0), Vector3(4.0, 4.0, 4.0))
	_spawn_glb("res://assets/environment/indian_village_scene.glb", Vector3(-23.0, 0.0, -74.0), Vector3(4.0, 4.0, 4.0))
	_spawn_glb("res://assets/vehicles/indian_tourist_bus.glb", Vector3(0.0, 0.0, -62.0), Vector3(4.0, 4.0, 4.0))
	_spawn_glb("res://assets/vehicles/indian_state_transport_bus.glb", Vector3(-8.0, 0.0, -68.0), Vector3(4.0, 4.0, 4.0))
	_spawn_glb("res://assets/vehicles/indian_auto_rickshaw.glb", Vector3(-4.5, 0.0, -28.0), Vector3(2.5, 2.5, 2.5))
	_spawn_glb("res://assets/vehicles/indian_decorated_truck.glb", Vector3(13.0, 0.0, -76.0), Vector3(4.0, 4.0, 4.0))

func _spawn_glb(path: String, world_position: Vector3, model_scale: Vector3) -> void:
	if not ResourceLoader.exists(path):
		push_warning("Optional game asset missing: " + path)
		return
	var packed := load(path) as PackedScene
	if packed == null:
		push_warning("Could not load game asset: " + path)
		return
	var instance := packed.instantiate()
	if instance is Node3D:
		var node := instance as Node3D
		node.position = world_position
		node.scale = model_scale
		add_child(node)
	else:
		instance.queue_free()

func _build_camera() -> void:
	camera = Camera3D.new()
	camera.name = "ChaseCamera"
	camera.current = true
	camera.fov = 72.0
	camera.position = Vector3(0.0, 7.5, 15.5)
	add_child(camera)
	camera.look_at(bus.global_position + bus.global_transform.basis * Vector3(0.0, 1.8, -5.0), Vector3.UP)

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	layer.name = "HUD"
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(24.0, 20.0)
	panel.custom_minimum_size = Vector2(210.0, 72.0)
	layer.add_child(panel)
	var stack := VBoxContainer.new()
	panel.add_child(stack)
	speed_label = Label.new()
	speed_label.text = "0 km/h"
	speed_label.add_theme_font_size_override("font_size", 30)
	stack.add_child(speed_label)
	gear_label = Label.new()
	gear_label.text = "GEAR D"
	gear_label.add_theme_font_size_override("font_size", 18)
	stack.add_child(gear_label)
	engine_label = Label.new()
	engine_label.text = "ENGINE 650 RPM"
	engine_label.add_theme_font_size_override("font_size", 15)
	stack.add_child(engine_label)
	fuel_label = Label.new()
	fuel_label.text = "FUEL 260 L"
	fuel_label.add_theme_font_size_override("font_size", 15)
	stack.add_child(fuel_label)

func _make_hold_button(parent: Control, title: String, anchor_left: float, anchor_top: float, anchor_right: float, anchor_bottom: float) -> void:
	var button := Button.new()
	button.text = title
	button.anchor_left = anchor_left
	button.anchor_top = anchor_top
	button.anchor_right = anchor_right
	button.anchor_bottom = anchor_bottom
	button.offset_left = 12.0
	button.offset_top = 12.0
	button.offset_right = -12.0
	button.offset_bottom = -12.0
	button.add_theme_font_size_override("font_size", 22)
	button.focus_mode = Control.FOCUS_NONE
	parent.add_child(button)

func _build_touch_controls() -> void:
	var layer := CanvasLayer.new()
	layer.name = "TouchControls"
	add_child(layer)
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_PASS
	layer.add_child(root)
	_make_hold_button(root, "GEAR -", 0.15, 0.03, 0.28, 0.16)
	_make_hold_button(root, "GEAR +", 0.29, 0.03, 0.42, 0.16)
	_make_hold_button(root, "AUTO/MAN", 0.43, 0.03, 0.54, 0.16)
	_make_hold_button(root, "◀", 0.02, 0.69, 0.14, 0.96)
	_make_hold_button(root, "▶", 0.15, 0.69, 0.27, 0.96)
	_make_hold_button(root, "CLUTCH", 0.29, 0.78, 0.42, 0.96)
	_make_hold_button(root, "BRAKE", 0.72, 0.69, 0.85, 0.96)
	_make_hold_button(root, "ACCEL", 0.86, 0.69, 0.99, 0.96)
	_make_hold_button(root, "REVERSE", 0.43, 0.78, 0.57, 0.96)
	_make_hold_button(root, "HANDBRAKE", 0.58, 0.78, 0.71, 0.96)
	_make_hold_button(root, "LIGHTS", 0.55, 0.03, 0.68, 0.16)
	_make_hold_button(root, "HAZARD", 0.70, 0.03, 0.84, 0.16)
	_make_hold_button(root, "VIEW", 0.88, 0.03, 0.99, 0.16)

func _action_at_screen_position(position: Vector2) -> String:
	var viewport_size := get_viewport().get_visible_rect().size
	var point := Vector2(position.x / viewport_size.x, position.y / viewport_size.y)
	if point.y < 0.18:
		if point.x >= 0.15 and point.x < 0.28:
			return "gear_down"
		if point.x >= 0.29 and point.x < 0.42:
			return "gear_up"
		if point.x >= 0.43 and point.x < 0.54:
			return "transmission"
		if point.x >= 0.86:
			return "camera"
		if point.x >= 0.70 and point.x < 0.84:
			return "hazards"
		if point.x >= 0.55 and point.x < 0.68:
			return "lights"
	if point.y < 0.69:
		return ""
	if point.x < 0.14:
		return "left"
	if point.x < 0.29:
		return "right"
	if point.x >= 0.29 and point.x < 0.42:
		return "clutch"
	if point.x >= 0.43 and point.x < 0.57:
		return "reverse"
	if point.x >= 0.58 and point.x < 0.71:
		return "handbrake"
	if point.x >= 0.72 and point.x < 0.86:
		return "brake"
	if point.x >= 0.86:
		return "throttle"
	return ""

func _refresh_touch_controls() -> void:
	steer_left_pressed = active_touches.values().has("left")
	steer_right_pressed = active_touches.values().has("right")
	brake_pressed = active_touches.values().has("brake")
	throttle_pressed = active_touches.values().has("throttle")

func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed:
			var action := _action_at_screen_position(event.position)
			if action == "camera":
				camera_mode = (camera_mode + 1) % 2
			elif action == "lights":
				headlights_enabled = not headlights_enabled
				for headlight in headlight_nodes:
					headlight.visible = headlights_enabled
			elif action == "transmission":
				var next_mode := "manual" if bus.transmission_mode == "automatic" else "automatic"
				bus.set_transmission_mode(next_mode)
			elif action == "gear_up":
				bus.shift_up()
			elif action == "gear_down":
				bus.shift_down()
			elif action == "hazards":
				hazards_enabled = not hazards_enabled
			elif action != "":
				active_touches[event.index] = action
		else:
			active_touches.erase(event.index)
		_refresh_touch_controls()
	elif event is InputEventScreenDrag:
		var action := _action_at_screen_position(event.position)
		if action == "":
			active_touches.erase(event.index)
		else:
			active_touches[event.index] = action
		_refresh_touch_controls()

func _physics_process(delta: float) -> void:
	if not is_instance_valid(bus):
		return
	var throttle := 1.0 if throttle_pressed or Input.is_action_pressed("accelerate") else 0.0
	var brake := 1.0 if brake_pressed or Input.is_action_pressed("brake") else 0.0
	var steering := 0.0
	if steer_left_pressed or Input.is_action_pressed("steer_left"):
		steering -= 1.0
	if steer_right_pressed or Input.is_action_pressed("steer_right"):
		steering += 1.0
	bus.set_reverse(active_touches.values().has("reverse"))
	var handbrake := 1.0 if active_touches.values().has("handbrake") else 0.0
	var clutch := 1.0 if active_touches.values().has("clutch") else 0.0
	bus.set_clutch_input(clutch)
	bus.set_drive_input(throttle, brake, steering, handbrake)
	bus.physics_step(delta)
	speed_kmh = abs(bus.velocity.dot(-bus.global_transform.basis.z)) * 3.6
	speed_label.text = "%d km/h" % roundi(speed_kmh)
	gear_label.text = "%s  %s" % [bus.transmission_mode.to_upper(), bus.current_gear]
	engine_label.text = "ENGINE %d RPM" % roundi(bus.engine_rpm)
	fuel_label.text = "FUEL %d L" % roundi(bus.fuel_litres)

func _process(delta: float) -> void:
	if not is_instance_valid(bus) or not is_instance_valid(camera):
		return
	var local_camera := Vector3(-0.58, 2.72, -2.72) if camera_mode == 1 else Vector3(0.0, 7.5, 15.5)
	var look_target := Vector3(0.0, 2.45, -18.0) if camera_mode == 1 else Vector3(0.0, 2.1, -5.0)
	var target := bus.global_position + bus.global_transform.basis * local_camera
	camera.global_position = camera.global_position.lerp(target, 1.0 - exp(-4.0 * delta))
	camera.look_at(bus.global_position + bus.global_transform.basis * look_target, Vector3.UP)
	for wheel in wheel_nodes:
		wheel.rotate_object_local(Vector3.RIGHT, bus.longitudinal_speed * delta / 0.66)
	var indicator_on := hazards_enabled and int(Time.get_ticks_msec() / 500) % 2 == 0
	for indicator in indicator_nodes:
		indicator.visible = indicator_on
	if is_instance_valid(steering_wheel_node):
		steering_wheel_node.rotation.z = -bus.steering_angle * 1.8

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		throttle_pressed = false
		brake_pressed = false
		steer_left_pressed = false
		steer_right_pressed = false
		active_touches.clear()

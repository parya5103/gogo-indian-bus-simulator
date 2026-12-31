extends RefCounted
## Procedural Indian highway vertical-slice environment.
## Geometry is generated locally: no runtime network requests and no per-tree Nodes.

static func build(root: Node3D) -> void:
	_build_sky_and_sun(root)
	_build_ground(root)
	_build_highway(root)
	_build_roadside_vegetation(root)
	_build_landmarks(root)

static func _material(color: Color, roughness := 0.9, metallic := 0.0) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = roughness
	material.metallic = metallic
	return material

static func _mesh_box(root: Node3D, node_name: String, size: Vector3, position: Vector3, material: Material) -> MeshInstance3D:
	var instance := MeshInstance3D.new()
	instance.name = node_name
	var mesh := BoxMesh.new()
	mesh.size = size
	instance.mesh = mesh
	instance.position = position
	instance.material_override = material
	root.add_child(instance)
	return instance

static func _build_sky_and_sun(root: Node3D) -> void:
	var world := WorldEnvironment.new()
	world.name = "IndianHighwayEnvironment"
	var environment := Environment.new()
	environment.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_material := ProceduralSkyMaterial.new()
	sky_material.sky_top_color = Color(0.16, 0.34, 0.57)
	sky_material.sky_horizon_color = Color(0.77, 0.82, 0.83)
	sky_material.ground_bottom_color = Color(0.22, 0.25, 0.17)
	sky_material.ground_horizon_color = Color(0.65, 0.69, 0.61)
	sky.sky_material = sky_material
	environment.sky = sky
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(0.76, 0.78, 0.79)
	environment.ambient_light_energy = 0.8
	environment.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	world.environment = environment
	root.add_child(world)

	var sun := DirectionalLight3D.new()
	sun.name = "AfternoonSun"
	sun.rotation_degrees = Vector3(-42.0, -32.0, 0.0)
	sun.light_energy = 1.25
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 110.0
	root.add_child(sun)

static func _build_ground(root: Node3D) -> void:
	var ground := StaticBody3D.new()
	ground.name = "GroundCollision"
	var visual := MeshInstance3D.new()
	visual.name = "DryCentralIndiaTerrain"
	var plane := PlaneMesh.new()
	plane.size = Vector2(420.0, 1050.0)
	visual.mesh = plane
	visual.material_override = _material(Color(0.36, 0.39, 0.22), 1.0)
	visual.position = Vector3(0.0, -0.16, -420.0)
	ground.add_child(visual)
	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(420.0, 0.3, 1050.0)
	collision.shape = shape
	collision.position = Vector3(0.0, -0.31, -420.0)
	ground.add_child(collision)
	root.add_child(ground)

	# Low-poly ridgelines give the horizon depth without expensive terrain meshes.
	var hill_materials := [
		_material(Color(0.30, 0.36, 0.25), 1.0),
		_material(Color(0.37, 0.40, 0.28), 1.0),
		_material(Color(0.43, 0.43, 0.31), 1.0)
	]
	for i in range(18):
		var hill := MeshInstance3D.new()
		hill.name = "DistantVindhyaRidge_%02d" % i
		var sphere := SphereMesh.new()
		sphere.radial_segments = 10
		sphere.rings = 6
		sphere.height = 1.0
		sphere.radius = 1.0
		hill.mesh = sphere
		hill.material_override = hill_materials[i % hill_materials.size()]
		var side := -1.0 if i % 2 == 0 else 1.0
		hill.position = Vector3(side * (95.0 + float(i % 5) * 24.0), 5.0 + float(i % 4) * 2.0, -80.0 - float(i) * 48.0)
		hill.scale = Vector3(34.0 + float(i % 4) * 9.0, 14.0 + float(i % 3) * 5.0, 34.0 + float(i % 5) * 10.0)
		root.add_child(hill)

static func _build_highway(root: Node3D) -> void:
	var asphalt := _material(Color(0.105, 0.115, 0.12), 0.98)
	var shoulder := _material(Color(0.43, 0.39, 0.29), 1.0)
	var line := _material(Color(0.92, 0.88, 0.69), 0.75)
	var edge_line := _material(Color(0.91, 0.89, 0.82), 0.75)
	var concrete := _material(Color(0.57, 0.58, 0.55), 0.92)
	_mesh_box(root, "NH_ThreeLane_Asphalt", Vector3(12.0, 0.16, 900.0), Vector3(0.0, -0.02, -420.0), asphalt)
	var road_body := StaticBody3D.new()
	road_body.name = "HighwayRoadCollision"
	var road_collision := CollisionShape3D.new()
	var road_shape := BoxShape3D.new()
	road_shape.size = Vector3(12.0, 0.16, 900.0)
	road_collision.shape = road_shape
	road_collision.position = Vector3(0.0, -0.02, -420.0)
	road_body.add_child(road_collision)
	root.add_child(road_body)
	_mesh_box(root, "LeftGravelShoulder", Vector3(2.0, 0.12, 900.0), Vector3(-7.0, -0.035, -420.0), shoulder)
	_mesh_box(root, "RightGravelShoulder", Vector3(2.0, 0.12, 900.0), Vector3(7.0, -0.035, -420.0), shoulder)
	for x in [-5.65, 5.65]:
		_mesh_box(root, "SolidRoadEdge", Vector3(0.13, 0.025, 900.0), Vector3(x, 0.071, -420.0), edge_line)
	for lane_x in [-2.0, 2.0]:
		for z in range(-865, 35, 18):
			_mesh_box(root, "BrokenLaneLine_%s_%d" % [str(lane_x), abs(z)], Vector3(0.16, 0.028, 7.0), Vector3(lane_x, 0.073, float(z)), line)
	# Crash barriers and evenly spaced supports are deliberately batched into long runs.
	for side in [-1.0, 1.0]:
		var x: float = float(side) * 8.2
		_mesh_box(root, "WBeamGuardrail", Vector3(0.16, 0.34, 900.0), Vector3(x, 0.65, -420.0), concrete)
		for z in range(-860, 35, 12):
			_mesh_box(root, "GuardrailPost", Vector3(0.12, 0.72, 0.12), Vector3(x, 0.34, float(z)), concrete)
	# Reflective kilometre stones and roadside delineators.
	for z in range(-820, 0, 100):
		_mesh_box(root, "RoadDelineator", Vector3(0.18, 0.82, 0.18), Vector3(-8.9, 0.41, float(z)), edge_line)
		_mesh_box(root, "RoadDelineator", Vector3(0.18, 0.82, 0.18), Vector3(8.9, 0.41, float(z)), edge_line)

static func _add_multimesh(root: Node3D, node_name: String, mesh: Mesh, transforms: Array[Transform3D], material: Material) -> void:
	var multi := MultiMesh.new()
	multi.transform_format = MultiMesh.TRANSFORM_3D
	multi.mesh = mesh
	multi.instance_count = transforms.size()
	for i in range(transforms.size()):
		multi.set_instance_transform(i, transforms[i])
	var instance := MultiMeshInstance3D.new()
	instance.name = node_name
	instance.multimesh = multi
	instance.material_override = material
	root.add_child(instance)

static func _build_roadside_vegetation(root: Node3D) -> void:
	var trunk := CylinderMesh.new()
	trunk.top_radius = 0.18
	trunk.bottom_radius = 0.28
	trunk.height = 2.8
	trunk.radial_segments = 7
	var canopy := SphereMesh.new()
	canopy.radial_segments = 8
	canopy.rings = 5
	var trunks: Array[Transform3D] = []
	var crowns: Array[Transform3D] = []
	for i in range(54):
		var z := -18.0 - float(i) * 16.0
		for side in [-1.0, 1.0]:
			var x: float = float(side) * (15.0 + float((i * 7) % 11))
			var height := 2.5 + float((i * 3) % 5) * 0.35
			trunks.append(Transform3D(Basis().scaled(Vector3(1.0, height / 2.8, 1.0)), Vector3(x, height * 0.5, z + float((i % 3) * 4))))
			crowns.append(Transform3D(Basis().scaled(Vector3(2.0 + float(i % 3) * 0.35, 2.0, 2.0 + float(i % 4) * 0.3)), Vector3(x, height + 1.4, z + float((i % 3) * 4))))
	_add_multimesh(root, "BatchedNeemTreeTrunks", trunk, trunks, _material(Color(0.25, 0.16, 0.09), 1.0))
	_add_multimesh(root, "BatchedNeemCanopies", canopy, crowns, _material(Color(0.20, 0.34, 0.15), 1.0))

static func _build_landmarks(root: Node3D) -> void:
	var pole := _material(Color(0.20, 0.22, 0.22), 0.8, 0.45)
	var sign_face := _material(Color(0.035, 0.23, 0.17), 0.65)
	var sign_text := _material(Color(0.95, 0.92, 0.78), 0.7)
	for i in range(4):
		var z := -110.0 - float(i) * 205.0
		_mesh_box(root, "HighwaySignPost", Vector3(0.16, 4.2, 0.16), Vector3(9.8, 2.1, z), pole)
		_mesh_box(root, "HighwaySignBoard", Vector3(3.8, 1.45, 0.14), Vector3(9.8, 4.05, z), sign_face)
		var label := Label3D.new()
		label.name = "RouteSignText"
		label.text = ["INDORE • MADHYA PRADESH", "DHAR • MADHYA PRADESH", "BARWANI • MADHYA PRADESH", "MADHYA PRADESH HIGHWAY"][i]
		label.font_size = 40
		label.pixel_size = 0.006
		label.modulate = Color(0.98, 0.95, 0.82)
		label.position = Vector3(9.72, 4.05, z - 0.09)
		label.rotation.y = -PI * 0.5
		root.add_child(label)
	# A small roadside dhaba / bus stop cluster makes the road read as lived-in India.
	_add_building(root, "HighwayDhaba", Vector3(-18.0, 0.0, -155.0), Color(0.75, 0.48, 0.22))
	_add_building(root, "VillageShop", Vector3(-22.0, 0.0, -184.0), Color(0.68, 0.62, 0.42))
	_mesh_box(root, "BusStopPlatform", Vector3(7.0, 0.18, 5.0), Vector3(13.0, 0.09, -255.0), _material(Color(0.53, 0.52, 0.46), 1.0))
	_mesh_box(root, "BusStopRoof", Vector3(6.0, 0.22, 3.0), Vector3(13.0, 3.2, -255.0), _material(Color(0.17, 0.25, 0.27), 0.8))
	for x in [10.5, 15.5]:
		_mesh_box(root, "BusStopPillar", Vector3(0.18, 3.0, 0.18), Vector3(x, 1.55, -255.0), pole)
	var stop_label := Label3D.new()
	stop_label.text = "GRAM SEVA  •  BUS STOP"
	stop_label.font_size = 34
	stop_label.pixel_size = 0.006
	stop_label.position = Vector3(13.0, 3.25, -253.42)
	stop_label.modulate = Color(0.98, 0.92, 0.72)
	root.add_child(stop_label)

static func _add_building(root: Node3D, node_name: String, position: Vector3, wall_color: Color) -> void:
	var wall := _material(wall_color, 0.95)
	var roof := _material(Color(0.27, 0.17, 0.12), 1.0)
	_mesh_box(root, node_name + "_Walls", Vector3(8.0, 3.2, 6.0), position + Vector3(0.0, 1.6, 0.0), wall)
	_mesh_box(root, node_name + "_Roof", Vector3(8.8, 0.35, 6.8), position + Vector3(0.0, 3.35, 0.0), roof)
	_mesh_box(root, node_name + "_Door", Vector3(1.0, 2.0, 0.08), position + Vector3(0.0, 1.0, -3.05), _material(Color(0.20, 0.12, 0.07), 1.0))

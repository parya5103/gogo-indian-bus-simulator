extends SceneTree

const HighwayEnvironment = preload("res://scripts/highway_environment.gd")

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var root := Node3D.new()
	HighwayEnvironment.build(root)
	root.add_child_to_group("test_world")
	if not _check(root.get_node_or_null("NH_ThreeLane_Asphalt") is MeshInstance3D, "highway asphalt mesh must exist"):
		return
	if not _check(root.get_node_or_null("GroundCollision") is StaticBody3D, "terrain collision body must exist"):
		return
	if not _check(root.get_node_or_null("HighwayRoadCollision") is StaticBody3D, "road surface must have its own collision body"):
		return
	var road := root.get_node("NH_ThreeLane_Asphalt") as MeshInstance3D
	if not _check(road.mesh != null and road.mesh.get_aabb().size.z >= 899.0, "highway must provide a long continuous road segment"):
		return
	var trees := root.get_node_or_null("BatchedNeemCanopies") as MultiMeshInstance3D
	if not _check(trees != null and trees.multimesh.instance_count >= 100, "roadside tree canopy instances must be batched"):
		return
	if not _check(root.get_node_or_null("HighwayDhaba_Walls") is MeshInstance3D, "Indian roadside dhaba landmark must exist"):
		return
	if not _check(root.get_node_or_null("RouteSignText") is Label3D, "named Indian highway signage must exist"):
		return
	print("PASS: Indian highway environment geometry, collision, vegetation batching and landmarks")
	quit(0)

func _check(condition: bool, message: String) -> bool:
	if condition:
		return true
	push_error("TEST_FAIL: " + message)
	quit(1)
	return false

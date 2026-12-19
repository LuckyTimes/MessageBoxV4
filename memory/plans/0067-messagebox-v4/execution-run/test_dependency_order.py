"""An unfinished prerequisite must hold only its own consumers."""
import unittest
from argparse import Namespace

from coordinator import dispatch_order, start_blocker, transition


class DispatchOrderTest(unittest.TestCase):
    def test_partial_producer_does_not_release_consumer_or_hold_independent_work(self):
        execution = {"authorized": True, "implementationAuthorized": True}
        rows = [
            {"id": "producer", "status": "blocked", "dependencies": [],
             "execution": {**execution, "artifactReadyForDownstream": True}},
            {"id": "consumer", "status": "planned", "dependencies": ["producer"],
             "execution": {**execution, "dependencyGates": {"producer": "artifact_ready"}}},
            {"id": "independent", "status": "ready", "dependencies": [], "execution": execution},
        ]
        tasks = {row["id"]: row for row in rows}
        registry = {"meta": {"implementationAuthorized": True}, "tasks": rows}
        queue = {"maxConcurrent": 2, "tasks": [{"id": row["id"]} for row in rows]}

        self.assertEqual(dispatch_order(registry, queue, tasks)["next"], ["independent"])
        with self.assertRaisesRegex(ValueError, "Unresolved dependencies: producer"):
            transition(Namespace(task="consumer", status="in_progress"), registry, queue, tasks)
        tasks["producer"]["status"] = "done"
        self.assertEqual(dispatch_order(registry, queue, tasks)["next"], ["consumer", "independent"])


    def test_accepted_artifact_releases_only_the_consumer_with_that_gate(self):
        execution = {"authorized": True, "implementationAuthorized": True}
        rows = [
            {"id": "producer", "status": "blocked", "dependencies": [],
             "execution": {**execution, "artifactReadyForDownstream": True,
                           "artifactReadinessEvidence": {"path": "admissions/proof.json", "sha256": "a" * 64}}},
            {"id": "ui", "status": "planned", "dependencies": ["producer"],
             "execution": {**execution, "dependencyGates": {"producer": "artifact_ready"}}},
            {"id": "release", "status": "planned", "dependencies": ["producer"],
             "execution": execution},
        ]
        tasks = {row["id"]: row for row in rows}
        registry = {"meta": {"implementationAuthorized": True}, "tasks": rows}
        queue = {"maxConcurrent": 1, "tasks": [{"id": row["id"]} for row in rows]}

        self.assertEqual(dispatch_order(registry, queue, tasks)["next"], ["ui"])
        self.assertIsNone(start_blocker(tasks["ui"], registry, queue, tasks))
        self.assertEqual(start_blocker(tasks["release"], registry, queue, tasks),
                         "Unresolved dependencies: producer")

    def test_pair_that_releases_a_whole_card_precedes_a_high_fanout_branch(self):
        def task(key, deps=(), status="planned", authorized=True):
            return {"id": key, "status": status, "dependencies": list(deps),
                    "execution": {"authorized": authorized, "implementationAuthorized": authorized}}

        rows = [task("gateway"), task("calls"), task("sdk"), task("waiting", status="blocked"),
                task("joint", ["calls", "sdk"]), task("following", ["joint"]),
                task("g1", ["gateway", "waiting"]), task("g2", ["gateway", "waiting"]),
                task("owner-only", ["gateway"], authorized=False)]
        registry = {"meta": {"implementationAuthorized": True}, "tasks": rows}
        queue = {"maxConcurrent": 2, "tasks": [{"id": t["id"]} for t in rows]}
        tasks = {t["id"]: t for t in rows}
        self.assertEqual(dispatch_order(registry, queue, tasks)["next"], ["calls", "sdk"])
        tasks["calls"]["status"] = tasks["sdk"]["status"] = "done"
        queue["maxConcurrent"] = 1
        self.assertEqual(dispatch_order(registry, queue, tasks)["next"], ["joint"])
        queue["ownerPause"] = True
        self.assertEqual(dispatch_order(registry, queue, tasks)["eligible"], [])

    def test_shared_directories_hold_only_their_own_tasks(self):
        def card(key, path, status="ready"):
            return {"id": key, "status": status, "dependencies": [], "writeScope": [path],
                    "execution": {"authorized": True, "implementationAuthorized": True}}

        rows = [card("module", "apps/api"), card("child", "apps/api/index.ts"),
                card("sibling", "apps/api2/index.ts"), card("migration", "db/<generated>"),
                card("journal", "db/meta/journal.json")]
        tasks = {row["id"]: row for row in rows}
        registry = {"meta": {"implementationAuthorized": True}, "tasks": rows}
        queue = {"maxConcurrent": 3, "tasks": [{"id": row["id"]} for row in rows]}
        self.assertEqual(dispatch_order(registry, queue, tasks)["next"], ["module", "sibling", "migration"])
        tasks["module"]["status"] = tasks["migration"]["status"] = "in_progress"
        result = dispatch_order(registry, queue, tasks)
        self.assertEqual(result["next"], ["sibling"])
        self.assertEqual(result["waitingForFiles"], {"child": ["module"], "journal": ["migration"]})
        with self.assertRaisesRegex(ValueError, "Shared write paths are in use by module"):
            transition(Namespace(task="child", status="in_progress"), registry, queue, tasks)
        tasks["module"]["status"] = "done"
        self.assertEqual(dispatch_order(registry, queue, tasks)["next"], ["child", "sibling"])
        tasks["child"]["status"] = tasks["sibling"]["status"] = tasks["module"]["status"] = "done"
        tasks["migration"]["status"] = "ready"
        self.assertEqual(dispatch_order(registry, queue, tasks)["next"], ["migration"])


if __name__ == "__main__":
    unittest.main()

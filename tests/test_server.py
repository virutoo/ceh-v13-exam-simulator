import http.client
import json
import threading
import unittest

from dataset import prepare
from serve import Assets, HOST, LocalServer


def fixture():
    return {
        "modules": {"01": "Test"},
        "questions": [{
            "id": "M01-001", "module": "01", "question": "Prompt",
            "topic": "Label", "difficulty": "Easy", "explanation": "Reason",
            "correct_answer": "A", "options": list("ABCD"),
            "option_explanations": list("1234"),
        }],
    }


def encode(value):
    return prepare(json.dumps(value).encode())


class DatasetTests(unittest.TestCase):
    def test_index_and_version(self):
        data = fixture()
        first = json.loads(encode(data))
        self.assertEqual(first["moduleIndex"], {"01": ["M01-001"]})
        data["questions"][0]["private_note"] = "omitted"
        self.assertEqual(first, json.loads(encode(data)))
        data["questions"][0]["correct_answer"] = "B"
        self.assertNotEqual(first["version"], json.loads(encode(data))["version"])

    def test_bad_fields(self):
        for key, value in [("id", "M02-001"), ("module", "02"), ("question", ""),
                           ("options", list("ABCc")), ("option_explanations", ["a"]),
                           ("source", {"filename": "file", "page": 0}),
                           ("correct_answer", "AB"), ("difficulty", "Unknown")]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                data = fixture()
                data["questions"][0][key] = value
                encode(data)

    def test_counts_and_ids(self):
        data = fixture()
        for count in [0, 2, 1001]:
            with self.subTest(count=count), self.assertRaises(ValueError):
                encode(dict(data, questions=data["questions"] * count))

    def test_local_assets(self):
        with LocalServer((HOST, 0), Assets) as server:
            server.dataset = encode(fixture())
            worker = threading.Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                for path, status in [("/", 200), ("/app.mjs", 200), ("/bank.json", 200),
                                     ("/questions.json", 404), ("/serve.py", 404)]:
                    client = http.client.HTTPConnection(HOST, server.server_port, timeout=5)
                    try:
                        client.request("GET", path)
                        response = client.getresponse()
                        self.assertEqual(response.status, status)
                        if path == "/bank.json":
                            self.assertEqual(response.read(), server.dataset)
                    finally:
                        client.close()
            finally:
                server.shutdown()
                worker.join()


if __name__ == "__main__":
    unittest.main()

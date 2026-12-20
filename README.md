# CEH v13 Exam Simulator

An unofficial offline study app by **Rama Krishnan**. Practice by topic, take timed mock exams, review explanations, and track the questions you want to revisit.

**This release contains code only.** Bring your own questions in a local JSON file. No question banks, course materials, or official exam items are included. The project is independent of EC-Council.

## Start locally

1. Download and extract the [v1.0.0 source archive](https://github.com/virutoo/ceh-v13-exam-simulator/releases/tag/v1.0.0) or clone this repository.
2. Install Python 3.10 or later. Use a modern browser with JavaScript and local storage enabled. No Python packages or internet connection are required to run the app.
3. Prepare your file using the format below. Keep it outside the repository and pass its path to the server.

```sh
python -B serve.py "/path/to/questions.json"
```

On Windows, drag your JSON file onto **START_SIMULATOR.bat**. You can also put a file named `questions.json` beside `serve.py` and double-click the launcher. Git ignores JSON files by default.

Keep the console open and visit [the simulator](http://127.0.0.1:8765/). Press **Ctrl+C** in the console to stop. Use `--no-browser` to skip automatic opening or `--port 8766` to choose another port.

## File format

Use a UTF-8 JSON object with two fields. The `modules` object maps two-digit codes to module names. The `questions` array holds 1 to 1,000 records. Include at least one record per declared module.

| Question field | Required value |
| --- | --- |
| `id` | Unique string such as `M01-001`. Use the module code and three digits. |
| `module` | Two-digit string matching a key in `modules`, such as `"01"` |
| `topic`, `question`, `explanation` | Nonempty strings |
| `difficulty` | `Easy`, `Medium`, or `Hard` |
| `options` | Four distinct strings in A, B, C, D order |
| `correct_answer` | One uppercase letter from A to D |
| `option_explanations` | Four nonempty strings in the same order as the options |

Optional fields include a `learning_objective` string, a `source` object with a `filename` string and positive integer `page`, and an `additional_sources` array of such objects. References appear as text. The simulator never opens a referenced file.

The server checks the format at startup and builds the module index in memory. Restart it to load changes. Keep a copy of each file you use so that you can restore progress for that version.

## Practice and review

- **Quick practice** uses your defaults. **Study** shows feedback immediately and locks each answered question. **Custom exam** lets you filter topics and modules.
- **Mock exam** starts with up to 125 questions and a 240-minute timer. Adjust the count and time before starting. Answers stay editable until submission. The timer continues while the tab is closed.
- Use **1–4** to answer, **← / →** to move, **F** to flag, and **B** to bookmark when focus is outside form controls.
- **Results** counts skipped questions in the score. **Analytics** calculates accuracy from answered questions. **Revision** schedules mistakes immediately and spaces out repeated correct answers.

## Keep your progress

Progress is unencrypted and local to the browser profile and address, including the port. Use one tab at a time. In **Settings**, export your progress before changing the dataset, switching browsers, or clearing site data. Importing a compatible backup replaces existing progress after confirmation. If the dataset changes, restore the matching file and restart the server or use a separate port for the new dataset.

The local server binds to `127.0.0.1` and makes the loaded questions and answer keys available to local clients while running. Use it on a trusted computer. Keep data files and exported backups private.

## Tests

Run from the repository root with Python 3.10+ and Node.js 24. Tests use generated labels and require no course materials.

```sh
python -B -m unittest discover -s tests
node --test tests/engine.test.mjs
```

## License

The software and documentation are available under the [MIT License](LICENSE). Third-party trademarks belong to their respective owners. Use only content you have permission to use.

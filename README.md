# OOP Adaptive Learning: Frontend

This is the website part of our senior project. It helps students learn Object-Oriented Programming (in Java) at their own pace.

The idea is simple: a student takes a short placement test first. The site then skips what they already know and guides them through the rest, one topic at a time.

## How to open it

No install needed. Download the project and double-click `index.html`. It opens in your browser.

**Logging in (for now):**
- Students: type any username and any password. A new name makes a new student.
- Instructor: use the username `admin` with any password.

Logins aren't real yet. They'll work properly once we connect the backend.

## What a student can do

1. **Take a placement test.** Any topic they get fully right gets skipped.
2. **See what to study next** on their dashboard.
3. **Read a short lesson** for each topic, with a Java example.
4. **Take a quiz.** 80% or higher counts as passing that topic.
5. **Get feedback.** They see which answers were wrong and why.
6. **Track their progress**, including a map of how the topics connect.

If a student fails a quiz, the site tells them to review and try again. If they fail it twice, it sends them back to the earlier topic it builds on.

## What the instructor can do

- Add or edit topics
- Decide which topics must be finished before others unlock
- Write learning goals for each topic
- Add, edit or remove quiz questions
- See every student's progress and download it as a spreadsheet (CSV)
- Change the passing score
- Switch students between the **adaptive** path and a **normal fixed-order** path. This lets us compare the two for our evaluation next semester.

## The 9 topics

Classes & Objects → Constructors → Encapsulation → Methods & Overloading → Inheritance → Polymorphism → Abstract Classes & Interfaces → Exceptions → Collections

## How the files are organized

| File / folder | What it is |
|---|---|
| `index.html` and the other `.html` files | One file per page |
| `css/styles.css` | All the colors and styling |
| `js/data.js` | The course content: topics, lessons and questions |
| `js/adaptive.js` | The rules that decide what a student should do next |
| `js/api.js` | Where data is saved and loaded |
| `js/ui.js` | Pieces shared by every page, like the menu and sidebar |
| `js/pages/` | The code for each individual page |

## Notes for the backend

Right now everything is saved in the browser, so it's just for testing. Each person's data stays on their own computer.

To connect our Python + SQL backend, only `js/api.js` needs to change. Every function in that file has a comment showing which backend URL it should call. The pages themselves don't need to be touched.

## Still to do

- Real login and Google sign-in
- Attaching real videos to lessons
- Connecting to the backend and database

---

*Built with help from Claude (an AI coding assistant), based on our Senior Project I plan.*

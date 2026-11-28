/**
 * Represents a single course loaded from the JSON file.
 * Missing or badly typed fields are stored as null and shown as "Not listed".
 */
class Course {
    static MISSING_TEXT = "Not listed";
    static SEASON_ORDER = ["Winter", "Spring", "Summer", "Fall"];

    #id;
    #title;
    #department;
    #level;
    #credits;
    #instructor;
    #description;
    #semester;

    constructor(data) {
        if (data === null || typeof data !== "object" || Array.isArray(data)) {
            throw new TypeError("Course data must be an object.");
        }

        this.#id = Course.cleanText(data.id);
        this.#title = Course.cleanText(data.title);
        this.#department = Course.cleanText(data.department);
        this.#level = Course.cleanNumber(data.level);
        this.#credits = Course.cleanNumber(data.credits);
        this.#instructor = Course.cleanText(data.instructor);
        this.#description = Course.cleanText(data.description);
        this.#semester = Course.cleanText(data.semester);

        if (this.#id === null && this.#title === null) {
            throw new Error("Course must have at least an id or a title.");
        }
    }

    /** Returns a trimmed string, or null if the value is missing or empty. */
    static cleanText(value) {
        if (typeof value === "number") {
            return String(value);
        }
        if (typeof value !== "string" || value.trim() === "") {
            return null;
        }
        return value.trim();
    }

    /** Returns a finite number, or null if the value cannot be read as one. */
    static cleanNumber(value) {
        if (value === null || value === undefined || value === "") {
            return null;
        }
        const number = Number(value);
        return Number.isFinite(number) ? number : null;
    }

    get id() {
        return this.#id;
    }

    get title() {
        return this.#title;
    }

    get department() {
        return this.#department;
    }

    get level() {
        return this.#level;
    }

    get credits() {
        return this.#credits;
    }

    get instructor() {
        return this.#instructor;
    }

    get description() {
        return this.#description;
    }

    get semester() {
        return this.#semester;
    }

    /**
     * Returns the value of a field as text for showing on the page
     * and for matching against filter options.
     */
    getDisplayValue(fieldName) {
        const value = this[fieldName];
        return value === null || value === undefined ? Course.MISSING_TEXT : String(value);
    }

    /** Short label used in the course list. */
    getListLabel() {
        return {
            code: this.getDisplayValue("id"),
            title: this.getDisplayValue("title")
        };
    }

    /** Label/value pairs shown in the details panel, in display order. */
    getDetailRows() {
        return [
            ["Title", this.getDisplayValue("title")],
            ["Department", this.getDisplayValue("department")],
            ["Level", this.getDisplayValue("level")],
            ["Credits", this.getDisplayValue("credits")],
            ["Instructor", this.getDisplayValue("instructor")],
            ["Semester", this.getDisplayValue("semester")]
        ];
    }

    /**
     * Checks this course against the chosen filters.
     * filters looks like { department: "Art", level: "all", ... }.
     */
    matchesFilters(filters) {
        return Object.entries(filters).every(([fieldName, selectedValue]) =>
            selectedValue === "all" || this.getDisplayValue(fieldName) === selectedValue
        );
    }

    /**
     * Turns "Fall 2025" into a number that sorts in calendar order
     * (year * 10 + season position). Returns null if missing or invalid.
     */
    getSemesterSortValue() {
        if (this.#semester === null) {
            return null;
        }
        const match = /^(Winter|Spring|Summer|Fall) (\d{4})$/.exec(this.#semester);
        if (match === null) {
            return null;
        }
        const seasonIndex = Course.SEASON_ORDER.indexOf(match[1]);
        const year = Number(match[2]);
        return year * 10 + seasonIndex;
    }

    /** Compares two text values; missing values always go to the end. */
    static compareText(firstText, secondText, direction) {
        if (firstText === secondText) {
            return 0;
        }
        if (firstText === null) {
            return 1;
        }
        if (secondText === null) {
            return -1;
        }
        return direction * firstText.localeCompare(secondText, undefined, { numeric: true });
    }

    static compareById(firstCourse, secondCourse, direction = 1) {
        return Course.compareText(firstCourse.id, secondCourse.id, direction);
    }

    static compareByTitle(firstCourse, secondCourse, direction = 1) {
        return Course.compareText(firstCourse.title, secondCourse.title, direction);
    }

    /** Compares by semester date; missing or invalid semesters always go to the end. */
    static compareBySemester(firstCourse, secondCourse, direction = 1) {
        const firstValue = firstCourse.getSemesterSortValue();
        const secondValue = secondCourse.getSemesterSortValue();

        if (firstValue === secondValue) {
            return 0;
        }
        if (firstValue === null) {
            return 1;
        }
        if (secondValue === null) {
            return -1;
        }
        return direction * (firstValue - secondValue);
    }
}

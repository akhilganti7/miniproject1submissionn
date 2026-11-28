// ----- Page elements -----
const fileInput = document.getElementById("file-input");
const errorMessage = document.getElementById("error-message");
const warningMessage = document.getElementById("warning-message");
const filterSelects = document.querySelectorAll("select[data-field]");
const sortSelect = document.getElementById("sort-select");
const resetButton = document.getElementById("reset-button");
const resultCount = document.getElementById("result-count");
const courseList = document.getElementById("course-list");
const emptyMessage = document.getElementById("empty-message");
const detailsSection = document.getElementById("details-section");

const NUMERIC_FIELDS = ["level", "credits"];

const SORT_OPTIONS = {
    "id-asc": (first, second) => Course.compareById(first, second, 1),
    "id-desc": (first, second) => Course.compareById(first, second, -1),
    "title-asc": (first, second) => Course.compareByTitle(first, second, 1),
    "title-desc": (first, second) => Course.compareByTitle(first, second, -1),
    "semester-asc": (first, second) => Course.compareBySemester(first, second, 1),
    "semester-desc": (first, second) => Course.compareBySemester(first, second, -1)
};

// ----- App state -----
let allCourses = [];
let selectedCourse = null;

// ----- Loading the file -----

function handleFileSelected() {
    const file = fileInput.files[0];
    if (!file) {
        return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", () => loadCoursesFromText(reader.result));
    reader.addEventListener("error", () => showLoadError("The file could not be read."));
    reader.readAsText(file);
}

function loadCoursesFromText(fileText) {
    clearMessages();

    if (fileText.trim() === "") {
        showLoadError("The selected file is empty.");
        return;
    }

    let parsedData;
    try {
        parsedData = JSON.parse(fileText);
    } catch (error) {
        showLoadError("Invalid JSON file format.");
        return;
    }

    if (!Array.isArray(parsedData)) {
        showLoadError("The JSON file must contain a list (array) of courses.");
        return;
    }

    const { courses, skippedCount, duplicateCount } = buildCourses(parsedData);

    if (courses.length === 0) {
        showLoadError("No valid courses were found in this file.");
        return;
    }

    showLoadWarnings(skippedCount, duplicateCount);
    allCourses = courses;
    selectedCourse = null;
    setControlsEnabled(true);
    populateFilterOptions();
    resetControls();
    renderDetails();
    updateCourseList();
}

/** Turns raw JSON entries into Course objects, skipping bad entries and duplicate ids. */
function buildCourses(rawEntries) {
    const courses = [];
    const seenIds = new Set();
    let skippedCount = 0;
    let duplicateCount = 0;

    rawEntries.forEach((entry) => {
        let course;
        try {
            course = new Course(entry);
        } catch (error) {
            skippedCount++;
            return;
        }

        if (course.id !== null && seenIds.has(course.id)) {
            duplicateCount++;
            return;
        }
        if (course.id !== null) {
            seenIds.add(course.id);
        }
        courses.push(course);
    });

    return { courses, skippedCount, duplicateCount };
}

function showLoadError(message) {
    errorMessage.textContent = message;
    warningMessage.textContent = "";
    allCourses = [];
    selectedCourse = null;
    setControlsEnabled(false);
    populateFilterOptions();
    renderDetails();
    updateCourseList();
}

function showLoadWarnings(skippedCount, duplicateCount) {
    const warnings = [];
    if (skippedCount > 0) {
        warnings.push(`${skippedCount} invalid entr${skippedCount === 1 ? "y was" : "ies were"} skipped`);
    }
    if (duplicateCount > 0) {
        warnings.push(`${duplicateCount} duplicate course${duplicateCount === 1 ? " was" : "s were"} ignored`);
    }
    warningMessage.textContent = warnings.length > 0 ? `Note: ${warnings.join(" and ")}.` : "";
}

function clearMessages() {
    errorMessage.textContent = "";
    warningMessage.textContent = "";
}

// ----- Filter and sort controls -----

function setControlsEnabled(isEnabled) {
    filterSelects.forEach((select) => {
        select.disabled = !isEnabled;
    });
    sortSelect.disabled = !isEnabled;
    resetButton.disabled = !isEnabled;
}

function resetControls() {
    filterSelects.forEach((select) => {
        select.value = "all";
    });
    sortSelect.value = "none";
}

/** Fills every filter drop-down with the unique values found in the loaded courses. */
function populateFilterOptions() {
    filterSelects.forEach((select) => {
        const fieldName = select.dataset.field;
        const uniqueValues = getUniqueValues(fieldName);

        select.replaceChildren(createOption("all", "All"));
        uniqueValues.forEach((value) => select.appendChild(createOption(value, value)));
    });
}

/** Returns the sorted unique display values for one field, with "Not listed" last. */
function getUniqueValues(fieldName) {
    const values = new Set(allCourses.map((course) => course.getDisplayValue(fieldName)));
    const hasMissing = values.delete(Course.MISSING_TEXT);

    const sortedValues = [...values].sort((first, second) =>
        NUMERIC_FIELDS.includes(fieldName) ? Number(first) - Number(second) : first.localeCompare(second)
    );

    if (hasMissing) {
        sortedValues.push(Course.MISSING_TEXT);
    }
    return sortedValues;
}

function createOption(value, label) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    return option;
}

function getSelectedFilters() {
    const filters = {};
    filterSelects.forEach((select) => {
        filters[select.dataset.field] = select.value;
    });
    return filters;
}

function getVisibleCourses() {
    const filters = getSelectedFilters();
    const visibleCourses = allCourses.filter((course) => course.matchesFilters(filters));

    const compareCourses = SORT_OPTIONS[sortSelect.value];
    if (compareCourses) {
        visibleCourses.sort(compareCourses);
    }
    return visibleCourses;
}

function handleReset() {
    resetControls();
    updateCourseList();
}

// ----- Rendering -----

function updateCourseList() {
    const visibleCourses = getVisibleCourses();
    courseList.replaceChildren(...visibleCourses.map(createCourseListItem));

    if (allCourses.length === 0) {
        emptyMessage.textContent = "Upload a JSON file to see courses.";
        resultCount.textContent = "";
    } else {
        emptyMessage.textContent = visibleCourses.length === 0 ? "No courses match the selected filters." : "";
        resultCount.textContent = `Showing ${visibleCourses.length} of ${allCourses.length} courses`;
    }
}

function createCourseListItem(course) {
    const listItem = document.createElement("li");
    listItem.tabIndex = 0;
    if (course === selectedCourse) {
        listItem.classList.add("selected");
    }

    const { code, title } = course.getListLabel();
    const codeSpan = document.createElement("span");
    codeSpan.className = "course-code";
    codeSpan.textContent = code;
    const titleSpan = document.createElement("span");
    titleSpan.className = "course-title";
    titleSpan.textContent = title;
    listItem.append(codeSpan, titleSpan);

    listItem.addEventListener("click", () => selectCourse(course, listItem));
    listItem.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            selectCourse(course, listItem);
        }
    });
    return listItem;
}

function selectCourse(course, listItem) {
    selectedCourse = course;
    courseList.querySelectorAll("li.selected").forEach((item) => item.classList.remove("selected"));
    listItem.classList.add("selected");
    renderDetails();
}

function renderDetails() {
    if (selectedCourse === null) {
        const placeholder = document.createElement("p");
        placeholder.className = "placeholder";
        placeholder.textContent = "Click a course to see its details.";
        detailsSection.replaceChildren(placeholder);
        return;
    }

    const heading = document.createElement("h3");
    heading.textContent = selectedCourse.getDisplayValue("id");

    const rows = selectedCourse.getDetailRows().map(([label, value]) => {
        const row = document.createElement("p");
        const labelElement = document.createElement("strong");
        labelElement.textContent = `${label}: `;
        row.append(labelElement, value);
        return row;
    });

    const description = document.createElement("p");
    description.textContent = selectedCourse.description ?? "No description available.";

    detailsSection.replaceChildren(heading, ...rows, description);
}

// ----- Event listeners -----

fileInput.addEventListener("change", handleFileSelected);
filterSelects.forEach((select) => select.addEventListener("change", updateCourseList));
sortSelect.addEventListener("change", updateCourseList);
resetButton.addEventListener("click", handleReset);

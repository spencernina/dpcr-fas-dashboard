// ========================================
// dPCR FAS DASHBOARD
// ========================================

let allOpportunities = [];

// ========================================
// TEAM DEFINITIONS
// ========================================

const dpcrFASTeam = [
    "Yotam Blech-Hermoni",
    "Zacharia Belgacem",
    "Daniel Yu",
    "Julia Adams",
    "Michael Busche",
    "Nicole Rubin Romero"
];

const foundationFASTeam = [
    "Anna Babushkina",
    "Ashley Adler",
    "Drew Allen",
    "Frank Fischinger",
    "Joanna Plunkitt",
    "Megan Gallagher",
    "Sim Winitz",
    "Yan Ouyang",
    "Amanda Gonzalez",
    "Saliha Majdoul"
];

// ========================================
// NAME NORMALIZATION
// ========================================

function normalizeFASName(name) {
    return String(name || "")
        .trim()
        .toLowerCase()
        .replace(/[-–—]/g, " ")
        .replace(/\s+/g, " ");
}

const dpcrFASNames = new Set(dpcrFASTeam.map(normalizeFASName));
const foundationFASNames = new Set(foundationFASTeam.map(normalizeFASName));

function isDpcrFAS(name) {
    return dpcrFASNames.has(normalizeFASName(name));
}

function isFoundationFAS(name) {
    return foundationFASNames.has(normalizeFASName(name));
}

// ========================================
// QIACUITY INSTRUMENTS
// ========================================

const qiacuityInstruments = new Set([
    "qiacuity one, 2-plex",
    "qiacuity one, 5-plex",
    "qiacuity four",
    "qiacuity eight",
    "qiacuitydx"
]);

function isQIAcuity(instrumentType) {
    return qiacuityInstruments.has(
        String(instrumentType || "").trim().toLowerCase()
    );
}

// ========================================
// OPPORTUNITY TYPE
// ========================================

function getOpportunityType(row) {
    return String(row["Opportunity Type"] || "").trim().toLowerCase();
}

function isValidOpportunityType(row) {
    const type = getOpportunityType(row);
    return type === "instrument" || type === "consumable";
}

// ========================================
// SUBJECT EXCLUSIONS
// ========================================

// Case-sensitive: only uppercase DNC is excluded.
function isDNC(subject) {
    return String(subject || "").includes("DNC");
}

// Matches Power BI: exclude "Pre-" and "pre-".
function isPreSalesActivity(subject) {
    const value = String(subject || "");
    return value.includes("Pre-") || value.includes("pre-");
}

// ========================================
// EXCLUDED OPPORTUNITY REASONS
// ========================================

// Matches Power BI. Case-sensitive comparison.
const excludedReasons = new Set([
    "Business Closure",
    "Business Closure or Contact Lost",
    "Lost or No Funding",
    "Rejected - no funding"
]);

function isExcludedReason(reason) {
    return excludedReasons.has(String(reason || "").trim());
}

// ========================================
// OPPORTUNITY STAGES
// ========================================

function normalizeStage(stage) {
    return String(stage || "").trim().toLowerCase();
}

function isWon(stage) {
    const value = normalizeStage(stage);
    return value === "order" || value === "order partially won";
}

function isLost(stage) {
    return normalizeStage(stage) === "lost";
}

function isClosed(stage) {
    return isWon(stage) || isLost(stage);
}

const openStages = new Set([
    "universe",
    "above the funnel",
    "enter the funnel",
    "mid funnel",
    "best few - upside",
    "best few - forecastable"
]);

function isOpen(stage) {
    return openStages.has(normalizeStage(stage));
}

// ========================================
// DATE HELPERS
// ========================================

function getDateInfo(dateValue) {
    if (!dateValue) {
        return null;
    }

    const value = String(dateValue).trim();
    let year;
    let month;
    let day;

    // M/D/YYYY
    const usMatch = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s|$)/);

    // YYYY-MM-DD
    const isoMatch = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]|$)/);

    if (usMatch) {
        month = Number(usMatch[1]);
        day = Number(usMatch[2]);
        year = Number(usMatch[3]);
    } else if (isoMatch) {
        year = Number(isoMatch[1]);
        month = Number(isoMatch[2]);
        day = Number(isoMatch[3]);
    } else {
        return null;
    }

    const date = new Date(0);
    date.setFullYear(year, month - 1, day);
    date.setHours(0, 0, 0, 0);

    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) {
        return null;
    }

    return {
        year,
        month,
        day,
        quarter: "Q" + Math.ceil(month / 3),
        timestamp: date.getTime()
    };
}

// Closed: Opportunity Won/Lost Date, fallback Close Date.
// Open:   Close Date (expected close).
function getCommercialDateInfo(row) {
    const stage = row["Opportunity Stage"];

    if (isClosed(stage)) {
        return (
            getDateInfo(row["Opportunity Won/Lost Date"]) ||
            getDateInfo(row["Close Date"])
        );
    }

    if (isOpen(stage)) {
        return getDateInfo(row["Close Date"]);
    }

    return null;
}

// ========================================
// NUMBER HELPERS
// ========================================

function parseNumber(value) {
    if (value === null || value === undefined || value === "") {
        return 0;
    }

    const originalValue = String(value).trim();

    const isNegative =
        originalValue.startsWith("(") && originalValue.endsWith(")");

    const cleanedValue = originalValue.replace(/USD|[$,\s()]/g, "");
    const number = Number(cleanedValue);

    if (!Number.isFinite(number)) {
        return 0;
    }

    return isNegative ? -number : number;
}

const currencyFormatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
});

function formatCurrency(value) {
    return currencyFormatter.format(value);
}

// ========================================
// CSV PARSER
// ========================================

function parseCSVRows(csvText) {
    const rows = [];
    let row = [];
    let value = "";
    let insideQuotes = false;

    for (let i = 0; i < csvText.length; i++) {
        const character = csvText[i];
        const nextCharacter = csvText[i + 1];

        if (character === '"') {
            if (insideQuotes && nextCharacter === '"') {
                value += '"';
                i++;
            } else {
                insideQuotes = !insideQuotes;
            }
        } else if (character === "," && !insideQuotes) {
            row.push(value);
            value = "";
        } else if ((character === "\n" || character === "\r") && !insideQuotes) {
            if (character === "\r" && nextCharacter === "\n") {
                i++;
            }

            row.push(value);
            value = "";

            if (row.some(cell => String(cell).trim() !== "")) {
                rows.push(row);
            }

            row = [];
        } else {
            value += character;
        }
    }

    if (insideQuotes) {
        throw new Error("CSV contains an unclosed quoted field.");
    }

    row.push(value);

    if (row.some(cell => String(cell).trim() !== "")) {
        rows.push(row);
    }

    return rows;
}

function parseCSV(csvText) {
    const rows = parseCSVRows(csvText);

    if (rows.length === 0) {
        return [];
    }

    const headers = rows[0].map((header, index) => {
        let cleanedHeader = String(header).trim();

        if (index === 0) {
            cleanedHeader = cleanedHeader.replace(/^\uFEFF/, "");
        }

        return cleanedHeader;
    });

    return rows.slice(1).map(values => {
        const opportunity = {};

        headers.forEach((header, index) => {
            opportunity[header] =
                values[index] !== undefined
                    ? String(values[index]).trim()
                    : "";
        });

        return opportunity;
    });
}

// ========================================
// PREPARE ACTIVITY RECORDS
// ========================================

function prepareActivities(rows) {
    return rows
        .filter(row => {
            // Instrument and Consumable only (Service excluded)
            if (!isValidOpportunityType(row)) {
                return false;
            }

            // Uppercase DNC
            if (isDNC(row["Subject"])) {
                return false;
            }

            // Pre- / pre-
            if (isPreSalesActivity(row["Subject"])) {
                return false;
            }

            // Power BI Reason exclusions
            if (isExcludedReason(row["Reason"])) {
                return false;
            }

            // Recognized FAS only
            const assigned = row["Assigned"];

            if (!isDpcrFAS(assigned) && !isFoundationFAS(assigned)) {
                return false;
            }

            // Opportunity ID required
            if (!String(row["Opportunity ID"] || "").trim()) {
                return false;
            }

            // Activity Created Date required
            return getDateInfo(row["Created Date"]) !== null;
        })
        .map(row => ({
            ...row,

            // FAS activity / demo date
            _demoDateInfo: getDateInfo(row["Created Date"]),

            _team: isDpcrFAS(row["Assigned"]) ? "dpcr" : "foundation"
        }));
}

// ========================================
// GROUP BY OPPORTUNITY ID
// ========================================

function groupByOpportunity(activities) {
    const groups = new Map();

    activities.forEach(activity => {
        const id = String(activity["Opportunity ID"]).trim();

        if (!groups.has(id)) {
            groups.set(id, []);
        }

        groups.get(id).push(activity);
    });

    return groups;
}

// ========================================
// SELECT MOST RECENT ACTIVITY
// ========================================

function selectMostRecent(activities) {
    if (activities.length === 0) {
        return null;
    }

    return activities.reduce((latest, current) => {
        if (!latest) {
            return current;
        }

        const currentDate = current._demoDateInfo.timestamp;
        const latestDate = latest._demoDateInfo.timestamp;

        if (currentDate > latestDate) {
            return current;
        }

        // Same-day tie-breaker: Activity ID gives a stable,
        // repeatable selection. It does not imply time order.
        if (currentDate === latestDate) {
            const currentID = String(current["Activity ID"] || "");
            const latestID = String(latest["Activity ID"] || "");

            if (currentID > latestID) {
                return current;
            }
        }

        return latest;
    }, null);
}

// ========================================
// OPPORTUNITY ATTRIBUTION
// ========================================

function selectActivityForTeam(activities, targetTeam) {
    const dpcrActivities =
        activities.filter(activity => activity._team === "dpcr");

    const foundationActivities =
        activities.filter(activity => activity._team === "foundation");

    const latestActivity = selectMostRecent(activities);

    if (!latestActivity) {
        return null;
    }

    // ---- CONSUMABLE ----
    // Each participating team gets credit once.
    if (getOpportunityType(latestActivity) === "consumable") {
        if (targetTeam === "dpcr") {
            return selectMostRecent(dpcrActivities);
        }

        if (targetTeam === "foundation") {
            return selectMostRecent(foundationActivities);
        }

        return null;
    }

    // ---- INSTRUMENT ----
    const instrumentType = latestActivity["Instrument Type"];
    const hasInstrumentType = String(instrumentType || "").trim() !== "";

    if (hasInstrumentType) {
        // QIAcuity -> dPCR priority; otherwise Foundation priority
        const priorityTeam = isQIAcuity(instrumentType) ? "dpcr" : "foundation";

        const priorityActivities =
            priorityTeam === "dpcr" ? dpcrActivities : foundationActivities;

        if (priorityActivities.length > 0) {
            return targetTeam === priorityTeam
                ? selectMostRecent(priorityActivities)
                : null;
        }

        // Priority team didn't participate:
        // credit the team that actually supported it.
        const fallbackTeam = priorityTeam === "dpcr" ? "foundation" : "dpcr";

        if (targetTeam !== fallbackTeam) {
            return null;
        }

        return selectMostRecent(
            fallbackTeam === "dpcr" ? dpcrActivities : foundationActivities
        );
    }

    // ---- MISSING INSTRUMENT TYPE ----
    // Team of the most recent qualifying activity.
    return latestActivity._team === targetTeam ? latestActivity : null;
}

// ========================================
// DEDUPLICATE OPPORTUNITIES
// ========================================

function deduplicateOpportunities(activities, targetTeam) {
    const groups = groupByOpportunity(activities);
    const selectedOpportunities = [];

    groups.forEach(opportunityActivities => {
        const selected = selectActivityForTeam(opportunityActivities, targetTeam);

        if (selected) {
            selectedOpportunities.push({
                ...selected,
                _commercialDateInfo: getCommercialDateInfo(selected)
            });
        }
    });

    return selectedOpportunities;
}

// ========================================
// FILTER HELPERS
// ========================================

function getSelectValue(id) {
    const element = document.getElementById(id);
    return element ? element.value : "all";
}

function matchesPeriod(dateInfo, selectedYear, selectedQuarter) {
    const matchesYear =
        selectedYear === "all" ||
        (dateInfo !== null && String(dateInfo.year) === selectedYear);

    const matchesQuarter =
        selectedQuarter === "all" ||
        (dateInfo !== null && dateInfo.quarter === selectedQuarter);

    return matchesYear && matchesQuarter;
}

// Shared filters: Opportunity Type + Demo Year/Quarter.
// Demo date = Created Date of the credited FAS activity.
function matchesSharedFilters(row) {
    const selectedType = getSelectValue("opportunity-type-filter");

    const matchesType =
        selectedType === "all" || getOpportunityType(row) === selectedType;

    const matchesDemo = matchesPeriod(
        row._demoDateInfo,
        getSelectValue("demo-year-filter"),
        getSelectValue("demo-quarter-filter")
    );

    return matchesType && matchesDemo;
}

// ========================================
// CLOSED OPPORTUNITIES
// ========================================

// Enabled Revenue + WIN%
// Filtered by Close Year / Close Quarter
// (Opportunity Won/Lost Date, fallback Close Date)

function getFilteredClosedOpportunities() {
    const selectedYear = getSelectValue("closed-year-filter");
    const selectedQuarter = getSelectValue("closed-quarter-filter");

    return allOpportunities.filter(row =>
        isClosed(row["Opportunity Stage"]) &&
        matchesSharedFilters(row) &&
        matchesPeriod(row._commercialDateInfo, selectedYear, selectedQuarter)
    );
}

function calculateClosedKPIs(opportunities) {
    let enabledRevenue = 0;
    let wins = 0;
    let losses = 0;

    opportunities.forEach(row => {
        const stage = row["Opportunity Stage"];

        if (isWon(stage)) {
            enabledRevenue += parseNumber(row["Amount (converted)"]);
            wins++;
        } else if (isLost(stage)) {
            losses++;
        }
    });

    const totalClosed = wins + losses;

    return {
        enabledRevenue,
        wins,
        losses,
        winRate: totalClosed > 0 ? (wins / totalClosed) * 100 : 0
    };
}

function refreshClosedSection() {
    const opportunities = getFilteredClosedOpportunities();
    const results = calculateClosedKPIs(opportunities);

    setText("enabled-revenue", formatCurrency(results.enabledRevenue));
    setText("win-rate", results.winRate.toFixed(1) + "%");

    console.log("--- CLOSED OPPORTUNITIES ---");
    console.log("Closed opportunities:", opportunities.length);
    console.log("Enabled Revenue:", results.enabledRevenue);
    console.log("Wins:", results.wins);
    console.log("Losses:", results.losses);
    console.log("WIN%:", results.winRate);
}

// ========================================
// OPEN OPPORTUNITIES
// ========================================

// Open Pipeline + Weighted Revenue
// Filtered by Expected Close Year / Quarter (Close Date)

function getFilteredOpenOpportunities() {
    const selectedYear = getSelectValue("open-year-filter");
    const selectedQuarter = getSelectValue("open-quarter-filter");
    const selectedType = getSelectValue("opportunity-type-filter");

    // Open pipeline ignores Demo Year/Quarter:
    // every open opportunity counts, regardless of
    // when the FAS supported it.
    return allOpportunities.filter(row =>
        isOpen(row["Opportunity Stage"]) &&
        (selectedType === "all" || getOpportunityType(row) === selectedType) &&
        matchesPeriod(row._commercialDateInfo, selectedYear, selectedQuarter)
    );
}

function calculateOpenKPIs(opportunities) {
    let openPipeline = 0;
    let weightedRevenue = 0;

    opportunities.forEach(row => {
        openPipeline += parseNumber(row["Amount (converted)"]);
        weightedRevenue += parseNumber(row["Expected Revenue (converted)"]);
    });

    return { openPipeline, weightedRevenue };
}

function refreshOpenSection() {
    const opportunities = getFilteredOpenOpportunities();
    const results = calculateOpenKPIs(opportunities);

    setText("open-pipeline", formatCurrency(results.openPipeline));
    setText("weighted-revenue", formatCurrency(results.weightedRevenue));

    console.log("--- OPEN OPPORTUNITIES ---");
    console.log("Open opportunities:", opportunities.length);
    console.log("Open Pipeline:", results.openPipeline);
    console.log("Weighted Revenue:", results.weightedRevenue);
}

// ========================================
// DISPLAY HELPERS
// ========================================

function setText(id, text) {
    const element = document.getElementById(id);

    if (!element) {
        throw new Error("Missing element in index.html: " + id);
    }

    element.textContent = text;
}

function refreshDashboard() {
    refreshClosedSection();
    refreshOpenSection();
}

// ========================================
// YEAR DROPDOWNS
// ========================================

// Builds a year dropdown from the given opportunities,
// using the supplied date field, and keeps the current
// selection if it still exists.

function populateYearFilter(filterId, opportunities, dateField) {
    const yearFilter = document.getElementById(filterId);

    if (!yearFilter) {
        return;
    }

    const previousSelection = yearFilter.value;

    const years = [
        ...new Set(
            opportunities
                .map(row => row[dateField])
                .filter(dateInfo => dateInfo !== null && dateInfo !== undefined)
                .map(dateInfo => dateInfo.year)
        )
    ].sort((a, b) => a - b);

    yearFilter.innerHTML = "";

    const allYearsOption = document.createElement("option");
    allYearsOption.value = "all";
    allYearsOption.textContent = "All Years";
    yearFilter.appendChild(allYearsOption);

    years.forEach(year => {
        const option = document.createElement("option");
        option.value = String(year);
        option.textContent = String(year);
        yearFilter.appendChild(option);
    });

    const availableValues = [...yearFilter.options].map(option => option.value);

    yearFilter.value = availableValues.includes(previousSelection)
        ? previousSelection
        : "all";
}

// ========================================
// LOAD SALESFORCE DATA
// ========================================

async function loadOpportunityData() {
    try {
        const response = await fetch("./data/opportunities.csv", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error(
                "Could not load opportunities.csv. HTTP status: " +
                response.status
            );
        }

        const csvText = await response.text();
        const importedOpportunities = parseCSV(csvText);

        if (importedOpportunities.length === 0) {
            throw new Error("The opportunity CSV contains no data rows.");
        }

        // ---- VALIDATE REQUIRED COLUMNS ----
        const requiredColumns = [
            "Opportunity ID",
            "Activity ID",
            "Assigned",
            "Subject",
            "Created Date",
            "Instrument Type",
            "Opportunity Type",
            "Opportunity Stage",
            "Opportunity Won/Lost Date",
            "Close Date",
            "Reason",
            "Amount (converted)",
            "Expected Revenue (converted)"
        ];

        const missingColumns = requiredColumns.filter(column =>
            !Object.prototype.hasOwnProperty.call(importedOpportunities[0], column)
        );

        if (missingColumns.length > 0) {
            throw new Error("Missing CSV columns: " + missingColumns.join(", "));
        }

        // ---- PREPARE, ATTRIBUTE, DEDUPLICATE ----
        const validActivities = prepareActivities(importedOpportunities);

        allOpportunities = deduplicateOpportunities(validActivities, "dpcr");

        if (allOpportunities.length === 0) {
            throw new Error(
                "No opportunities matched the dPCR FAS attribution rules."
            );
        }

        const missingCommercialDates = allOpportunities.filter(
            row => row._commercialDateInfo === null
        ).length;

        console.log("Total Salesforce activity rows:", importedOpportunities.length);
        console.log("Valid FAS activity rows:", validActivities.length);
        console.log("Unique dPCR opportunities:", allOpportunities.length);
        console.log("Opportunities without a commercial reporting date:", missingCommercialDates);

        // ---- POPULATE YEAR DROPDOWNS ----

        // Demo Year: credited activity Created Date
        populateYearFilter(
            "demo-year-filter",
            allOpportunities,
            "_demoDateInfo"
        );

        // Close Year: Won/Lost Date (closed only)
        populateYearFilter(
            "closed-year-filter",
            allOpportunities.filter(row => isClosed(row["Opportunity Stage"])),
            "_commercialDateInfo"
        );

        // Expected Close Year: Close Date (open only)
        populateYearFilter(
            "open-year-filter",
            allOpportunities.filter(row => isOpen(row["Opportunity Stage"])),
            "_commercialDateInfo"
        );

        // ---- DISPLAY ----
        refreshDashboard();

    } catch (error) {
        console.error("Dashboard data error:", error);

        const errorMessage = "Data error. Check the browser Console.";

        ["enabled-revenue", "win-rate", "open-pipeline", "weighted-revenue"]
            .forEach(id => {
                const element = document.getElementById(id);

                if (element) {
                    element.textContent = errorMessage;
                }
            });
    }
}

// ========================================
// INITIALIZE DASHBOARD
// ========================================

function addChangeListener(id, handler) {
    const element = document.getElementById(id);

    if (element) {
        element.addEventListener("change", handler);
    }
}

function initializeDashboard() {
    // Shared filters refresh both sections
    addChangeListener("demo-year-filter", refreshClosedSection);
    addChangeListener("demo-quarter-filter", refreshClosedSection);
    addChangeListener("opportunity-type-filter", refreshDashboard);

    // Closed filters refresh the Closed section only
    addChangeListener("closed-year-filter", refreshClosedSection);
    addChangeListener("closed-quarter-filter", refreshClosedSection);

    // Open filters refresh the Open section only
    addChangeListener("open-year-filter", refreshOpenSection);
    addChangeListener("open-quarter-filter", refreshOpenSection);

    loadOpportunityData();
}

// ========================================
// START DASHBOARD
// ========================================

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeDashboard);
} else {
    initializeDashboard();
}

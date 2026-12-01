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

const dpcrFASNames = new Set(
    dpcrFASTeam.map(normalizeFASName)
);

const foundationFASNames = new Set(
    foundationFASTeam.map(normalizeFASName)
);

function isDpcrFAS(name) {
    return dpcrFASNames.has(
        normalizeFASName(name)
    );
}

function isFoundationFAS(name) {
    return foundationFASNames.has(
        normalizeFASName(name)
    );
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
        String(instrumentType || "")
            .trim()
            .toLowerCase()
    );
}

// ========================================
// OPPORTUNITY TYPE
// ========================================

function getOpportunityType(row) {
    return String(
        row["Opportunity Type"] || ""
    ).trim().toLowerCase();
}

function isValidOpportunityType(row) {
    const type = getOpportunityType(row);

    return (
        type === "instrument" ||
        type === "consumable"
    );
}

// ========================================
// DNC EXCLUSION
// ========================================

// Case-sensitive.
// Only uppercase DNC is excluded.

function isDNC(subject) {
    return String(subject || "")
        .includes("DNC");
}

// ========================================
// EXCLUDED OPPORTUNITY REASONS
// ========================================

// Matches Power BI exclusion rules.
// Case-sensitive comparison.

const excludedReasons = new Set([
    "Business Closure",
    "Business Closure or Contact Lost",
    "Lost or No Funding",
    "Rejected - no funding"
]);

function isExcludedReason(reason) {
    return excludedReasons.has(
        String(reason || "").trim()
    );
}

// ========================================
// OPPORTUNITY STAGES
// ========================================

function normalizeStage(stage) {
    return String(stage || "")
        .trim()
        .toLowerCase();
}

function isWon(stage) {
    const value = normalizeStage(stage);

    return (
        value === "order" ||
        value === "order partially won"
    );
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
    return openStages.has(
        normalizeStage(stage)
    );
}

function isLost(stage) {
    return normalizeStage(stage) === "lost";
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

    const usMatch = value.match(
        /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s|$)/
    );

    const isoMatch = value.match(
        /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]|$)/
    );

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

// ========================================
// NUMBER HELPERS
// ========================================

function parseNumber(value) {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return 0;
    }

    const originalValue =
        String(value).trim();

    const isNegative =
        originalValue.startsWith("(") &&
        originalValue.endsWith(")");

    const cleanedValue =
        originalValue.replace(
            /USD|[$,\s()]/g,
            ""
        );

    const number = Number(cleanedValue);

    if (!Number.isFinite(number)) {
        return 0;
    }

    return isNegative ? -number : number;
}

const currencyFormatter = new Intl.NumberFormat(
    "en-US",
    {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0
    }
);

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

            if (
                insideQuotes &&
                nextCharacter === '"'
            ) {
                value += '"';
                i++;
            } else {
                insideQuotes = !insideQuotes;
            }

        } else if (
            character === "," &&
            !insideQuotes
        ) {

            row.push(value);
            value = "";

        } else if (
            (character === "\n" || character === "\r") &&
            !insideQuotes
        ) {

            if (
                character === "\r" &&
                nextCharacter === "\n"
            ) {
                i++;
            }

            row.push(value);
            value = "";

            if (
                row.some(cell =>
                    String(cell).trim() !== ""
                )
            ) {
                rows.push(row);
            }

            row = [];

        } else {

            value += character;

        }
    }

    if (insideQuotes) {
        throw new Error(
            "CSV contains an unclosed quoted field."
        );
    }

    row.push(value);

    if (
        row.some(cell =>
            String(cell).trim() !== ""
        )
    ) {
        rows.push(row);
    }

    return rows;
}

function parseCSV(csvText) {

    const rows = parseCSVRows(csvText);

    if (rows.length === 0) {
        return [];
    }

    const headers = rows[0].map(
        (header, index) => {

            let cleanedHeader =
                String(header).trim();

            if (index === 0) {
                cleanedHeader =
                    cleanedHeader.replace(
                        /^\uFEFF/,
                        ""
                    );
            }

            return cleanedHeader;
        }
    );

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

            // Exclude Service opportunities
            if (!isValidOpportunityType(row)) {
                return false;
            }

            // Exclude uppercase DNC activities
            if (isDNC(row["Subject"])) {
                return false;
            }

            // Exclude specified opportunity reasons
            if (isExcludedReason(row["Reason"])) {
                return false;
            }

            // Only recognized FAS team members
            const assigned = row["Assigned"];

            if (
                !isDpcrFAS(assigned) &&
                !isFoundationFAS(assigned)
            ) {
                return false;
            }

            // Opportunity ID is required
            if (!String(
                row["Opportunity ID"] || ""
            ).trim()) {
                return false;
            }

            // Activity date must be valid
            return getDateInfo(
                row["Created Date"]
            ) !== null;

        })
        .map(row => ({

            ...row,

            _dateInfo: getDateInfo(
                row["Created Date"]
            ),

            _team: isDpcrFAS(
                row["Assigned"]
            )
                ? "dpcr"
                : "foundation"

        }));
}

// ========================================
// GROUP BY OPPORTUNITY ID
// ========================================

function groupByOpportunity(activities) {

    const groups = new Map();

    activities.forEach(activity => {

        const id = String(
            activity["Opportunity ID"]
        ).trim();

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

    return activities.reduce(
        (latest, current) => {

            if (!latest) {
                return current;
            }

            const currentDate =
                current._dateInfo.timestamp;

            const latestDate =
                latest._dateInfo.timestamp;

            if (currentDate > latestDate) {
                return current;
            }

            // Stable tie-breaker for same-day
            // activities. Activity ID does not
            // establish chronological order.

            if (currentDate === latestDate) {

                const currentID = String(
                    current["Activity ID"] || ""
                );

                const latestID = String(
                    latest["Activity ID"] || ""
                );

                if (currentID > latestID) {
                    return current;
                }
            }

            return latest;

        },
        null
    );
}

// ========================================
// OPPORTUNITY ATTRIBUTION
// ========================================

function selectActivityForTeam(
    activities,
    targetTeam
) {

    const dpcrActivities =
        activities.filter(
            activity =>
                activity._team === "dpcr"
        );

    const foundationActivities =
        activities.filter(
            activity =>
                activity._team === "foundation"
        );

    const latestActivity =
        selectMostRecent(activities);

    if (!latestActivity) {
        return null;
    }

    const opportunityType =
        getOpportunityType(latestActivity);

    // ====================================
    // CONSUMABLE OPPORTUNITIES
    // ====================================

    // Each participating team receives
    // credit once per opportunity.

    if (opportunityType === "consumable") {

        if (targetTeam === "dpcr") {
            return selectMostRecent(
                dpcrActivities
            );
        }

        if (targetTeam === "foundation") {
            return selectMostRecent(
                foundationActivities
            );
        }

        return null;
    }

    // ====================================
    // INSTRUMENT OPPORTUNITIES
    // ====================================

    const instrumentType =
        latestActivity["Instrument Type"];

    const hasInstrumentType =
        String(instrumentType || "")
            .trim() !== "";

    if (hasInstrumentType) {

        const priorityTeam =
            isQIAcuity(instrumentType)
                ? "dpcr"
                : "foundation";

        const priorityActivities =
            priorityTeam === "dpcr"
                ? dpcrActivities
                : foundationActivities;

        // Priority team receives credit
        // when that team participated.

        if (priorityActivities.length > 0) {

            if (targetTeam !== priorityTeam) {
                return null;
            }

            return selectMostRecent(
                priorityActivities
            );
        }

        // If priority team did not
        // participate, credit the team
        // that actually provided support.

        const fallbackTeam =
            priorityTeam === "dpcr"
                ? "foundation"
                : "dpcr";

        if (targetTeam !== fallbackTeam) {
            return null;
        }

        return selectMostRecent(
            fallbackTeam === "dpcr"
                ? dpcrActivities
                : foundationActivities
        );
    }

    // ====================================
    // MISSING INSTRUMENT TYPE
    // ====================================

    // Use the most recent activity.
    // Do not automatically assign Foundation.

    if (latestActivity._team !== targetTeam) {
        return null;
    }

    return latestActivity;
}

// ========================================
// DEDUPLICATE OPPORTUNITIES
// ========================================

function deduplicateOpportunities(
    activities,
    targetTeam
) {

    const groups =
        groupByOpportunity(activities);

    const selectedOpportunities = [];

    groups.forEach(opportunityActivities => {

        const selected =
            selectActivityForTeam(
                opportunityActivities,
                targetTeam
            );

        if (selected) {
            selectedOpportunities.push(selected);
        }
    });

    return selectedOpportunities;
}

// ========================================
// KPI CALCULATIONS
// ========================================

function calculateEnabledRevenue(opportunities) {

    return opportunities
        .filter(row =>
            isWon(row["Opportunity Stage"])
        )
        .reduce((total, row) => {

            return total +
                parseNumber(
                    row["Amount (converted)"]
                );

        }, 0);
}

function calculateOpenPipeline(opportunities) {

    return opportunities
        .filter(row =>
            isOpen(row["Opportunity Stage"])
        )
        .reduce((total, row) => {

            return total +
                parseNumber(
                    row["Amount (converted)"]
                );

        }, 0);
}

function calculateWeightedRevenue(opportunities) {

    return opportunities
        .filter(row =>
            isOpen(row["Opportunity Stage"])
        )
        .reduce((total, row) => {

            return total +
                parseNumber(
                    row["Expected Revenue (converted)"]
                );

        }, 0);
}

function calculateWinRate(opportunities) {

    const wins = opportunities.filter(
        row => isWon(row["Opportunity Stage"])
    ).length;

    const losses = opportunities.filter(
        row => isLost(row["Opportunity Stage"])
    ).length;

    const totalClosed = wins + losses;

    if (totalClosed === 0) {
        return 0;
    }

    return (wins / totalClosed) * 100;
}

// ========================================
// DEMO YEAR FILTER
// ========================================

function populateDemoYearFilter(opportunities) {

    const yearFilter =
        document.getElementById(
            "demo-year-filter"
        );

    if (!yearFilter) {
        return;
    }

    const previousSelection =
        yearFilter.value;

    const years = [
        ...new Set(
            opportunities.map(
                row => row._dateInfo.year
            )
        )
    ].sort((a, b) => a - b);

    yearFilter.innerHTML = "";

    const allYearsOption =
        document.createElement("option");

    allYearsOption.value = "all";
    allYearsOption.textContent = "All Years";

    yearFilter.appendChild(allYearsOption);

    years.forEach(year => {

        const option =
            document.createElement("option");

        option.value = String(year);
        option.textContent = String(year);

        yearFilter.appendChild(option);
    });

    const availableValues = [
        ...yearFilter.options
    ].map(option => option.value);

    yearFilter.value =
        availableValues.includes(previousSelection)
            ? previousSelection
            : "all";
}

// ========================================
// COMBINED DASHBOARD FILTERS
// ========================================

function getFilteredOpportunities() {

    const yearFilter =
        document.getElementById("demo-year-filter");

    const quarterFilter =
        document.getElementById("demo-quarter-filter");

    const typeFilter =
        document.getElementById("opportunity-type-filter");

    const selectedYear = yearFilter
        ? yearFilter.value
        : "all";

    const selectedQuarter = quarterFilter
        ? quarterFilter.value
        : "all";

    const selectedType = typeFilter
        ? typeFilter.value
        : "all";

    return allOpportunities.filter(row => {

        const matchesYear =
            selectedYear === "all" ||
            String(row._dateInfo.year) === selectedYear;

        const matchesQuarter =
            selectedQuarter === "all" ||
            row._dateInfo.quarter === selectedQuarter;

        const matchesType =
            selectedType === "all" ||
            getOpportunityType(row) === selectedType;

        return (
            matchesYear &&
            matchesQuarter &&
            matchesType
        );
    });
}

// ========================================
// DISPLAY KPI RESULTS
// ========================================

function displayKPIs(opportunities) {

    const enabledRevenueElement =
        document.getElementById(
            "enabled-revenue"
        );

    const openPipelineElement =
        document.getElementById(
            "open-pipeline"
        );

    const weightedRevenueElement =
        document.getElementById(
            "weighted-revenue"
        );

    const winRateElement =
        document.getElementById(
            "win-rate"
        );

    if (
        !enabledRevenueElement ||
        !openPipelineElement ||
        !weightedRevenueElement ||
        !winRateElement
    ) {
        throw new Error(
            "One or more KPI elements are missing from index.html."
        );
    }

    const enabledRevenue =
        calculateEnabledRevenue(opportunities);

    const openPipeline =
        calculateOpenPipeline(opportunities);

    const weightedRevenue =
        calculateWeightedRevenue(opportunities);

    const winRate =
        calculateWinRate(opportunities);

    enabledRevenueElement.textContent =
        formatCurrency(enabledRevenue);

    openPipelineElement.textContent =
        formatCurrency(openPipeline);

    weightedRevenueElement.textContent =
        formatCurrency(weightedRevenue);

    winRateElement.textContent =
        winRate.toFixed(1) + "%";

    console.log(
        "dPCR FAS unique opportunities:",
        opportunities.length
    );

    console.log(
        "Enabled Revenue:",
        enabledRevenue
    );

    console.log(
        "Open Pipeline:",
        openPipeline
    );

    console.log(
        "Weighted Revenue:",
        weightedRevenue
    );

    console.log(
        "WIN%:",
        winRate
    );
}

// ========================================
// REFRESH DASHBOARD
// ========================================

function refreshDashboard() {

    const filteredOpportunities =
        getFilteredOpportunities();

    displayKPIs(filteredOpportunities);
}

// ========================================
// LOAD SALESFORCE DATA
// ========================================

async function loadOpportunityData() {

    try {

        const response = await fetch(
            "./data/opportunities.csv",
            {
                cache: "no-store"
            }
        );

        if (!response.ok) {

            throw new Error(
                "Could not load opportunities.csv. HTTP status: " +
                response.status
            );
        }

        const csvText =
            await response.text();

        const importedOpportunities =
            parseCSV(csvText);

        if (importedOpportunities.length === 0) {

            throw new Error(
                "The opportunity CSV contains no data rows."
            );
        }

        // ====================================
        // VALIDATE REQUIRED COLUMNS
        // ====================================

        const requiredColumns = [
            "Opportunity ID",
            "Activity ID",
            "Assigned",
            "Subject",
            "Created Date",
            "Instrument Type",
            "Opportunity Type",
            "Opportunity Stage",
            "Reason",
            "Amount (converted)",
            "Expected Revenue (converted)"
        ];

        const missingColumns =
            requiredColumns.filter(column => {

                return !Object.prototype.hasOwnProperty.call(
                    importedOpportunities[0],
                    column
                );
            });

        if (missingColumns.length > 0) {

            throw new Error(
                "Missing CSV columns: " +
                missingColumns.join(", ")
            );
        }

        // ====================================
        // PREPARE VALID ACTIVITIES
        // ====================================

        const validActivities =
            prepareActivities(
                importedOpportunities
            );

        // ====================================
        // APPLY dPCR ATTRIBUTION
        // ====================================

        allOpportunities =
            deduplicateOpportunities(
                validActivities,
                "dpcr"
            );

        console.log(
            "Total Salesforce activity rows:",
            importedOpportunities.length
        );

        console.log(
            "Valid FAS activity rows:",
            validActivities.length
        );

        console.log(
            "Unique dPCR opportunities:",
            allOpportunities.length
        );

        if (allOpportunities.length === 0) {

            throw new Error(
                "No opportunities matched the dPCR FAS attribution rules."
            );
        }

        // ====================================
        // POPULATE YEAR FILTER
        // ====================================

        populateDemoYearFilter(
            allOpportunities
        );

        // ====================================
        // DISPLAY DASHBOARD
        // ====================================

        refreshDashboard();

    } catch (error) {

        console.error(
            "Dashboard data error:",
            error
        );

        const errorMessage =
            "Data error. Check the browser Console.";

        [
            "enabled-revenue",
            "open-pipeline",
            "weighted-revenue",
            "win-rate"
        ].forEach(id => {

            const element =
                document.getElementById(id);

            if (element) {
                element.textContent =
                    errorMessage;
            }
        });
    }
}

// ========================================
// INITIALIZE DASHBOARD
// ========================================

function initializeDashboard() {

    const demoYearFilter =
        document.getElementById(
            "demo-year-filter"
        );

    if (demoYearFilter) {

        demoYearFilter.addEventListener(
            "change",
            refreshDashboard
        );
    }

    const opportunityTypeFilter =
        document.getElementById(
            "opportunity-type-filter"
        );

    if (opportunityTypeFilter) {

        opportunityTypeFilter.addEventListener(
            "change",
            refreshDashboard
        );
    }

    const demoQuarterFilter =
    document.getElementById("demo-quarter-filter");

if (demoQuarterFilter) {
    demoQuarterFilter.addEventListener(
        "change",
        refreshDashboard
    );
}
    loadOpportunityData();
}

// ========================================
// START DASHBOARD
// ========================================

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeDashboard
    );

} else {

    initializeDashboard();
}

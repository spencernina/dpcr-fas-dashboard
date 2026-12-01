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
    )
        .trim()
        .toLowerCase();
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
// PRE-SALES ACTIVITY EXCLUSION
// ========================================

// Matches the Power BI logic:
// Pre- and pre- are excluded.
//
// This is intentionally not converted
// to lowercase because the Power BI
// query explicitly checks these two forms.

function isPreSalesActivity(subject) {
    const value =
        String(subject || "");

    return (
        value.includes("Pre-") ||
        value.includes("pre-")
    );
}

// ========================================
// EXCLUDED OPPORTUNITY REASONS
// ========================================

// Matches the Power BI exclusion rules.
// Comparison is case-sensitive.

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
    const value =
        normalizeStage(stage);

    return (
        value === "order" ||
        value === "order partially won"
    );
}

function isLost(stage) {
    return (
        normalizeStage(stage) === "lost"
    );
}

function isClosed(stage) {
    return (
        isWon(stage) ||
        isLost(stage)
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

// ========================================
// DATE HELPERS
// ========================================

function getDateInfo(dateValue) {
    if (!dateValue) {
        return null;
    }

    const value =
        String(dateValue).trim();

    let year;
    let month;
    let day;

    // M/D/YYYY or MM/DD/YYYY
    const usMatch =
        value.match(
            /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s|$)/
        );

    // YYYY-MM-DD
    const isoMatch =
        value.match(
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

    const date =
        new Date(0);

    date.setFullYear(
        year,
        month - 1,
        day
    );

    date.setHours(
        0,
        0,
        0,
        0
    );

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
        quarter:
            "Q" +
            Math.ceil(month / 3),
        timestamp:
            date.getTime()
    };
}

// ========================================
// COMMERCIAL REPORTING DATE
// ========================================

// CLOSED OPPORTUNITIES:
// Opportunity Won/Lost Date
//
// Fallback:
// Close Date
//
// OPEN OPPORTUNITIES:
// Close Date represents expected close.

function getCommercialDateInfo(row) {
    const stage =
        row["Opportunity Stage"];

    if (isClosed(stage)) {
        return (
            getDateInfo(
                row[
                    "Opportunity Won/Lost Date"
                ]
            ) ||
            getDateInfo(
                row["Close Date"]
            )
        );
    }

    if (isOpen(stage)) {
        return getDateInfo(
            row["Close Date"]
        );
    }

    return null;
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

    const number =
        Number(cleanedValue);

    if (!Number.isFinite(number)) {
        return 0;
    }

    return isNegative
        ? -number
        : number;
}

const currencyFormatter =
    new Intl.NumberFormat(
        "en-US",
        {
            style: "currency",
            currency: "USD",
            maximumFractionDigits: 0
        }
    );

function formatCurrency(value) {
    return currencyFormatter.format(
        value
    );
}

// ========================================
// CSV PARSER
// ========================================

function parseCSVRows(csvText) {
    const rows = [];

    let row = [];
    let value = "";
    let insideQuotes = false;

    for (
        let i = 0;
        i < csvText.length;
        i++
    ) {
        const character =
            csvText[i];

        const nextCharacter =
            csvText[i + 1];

        if (character === '"') {
            if (
                insideQuotes &&
                nextCharacter === '"'
            ) {
                value += '"';
                i++;
            } else {
                insideQuotes =
                    !insideQuotes;
            }
        } else if (
            character === "," &&
            !insideQuotes
        ) {
            row.push(value);
            value = "";
        } else if (
            (
                character === "\n" ||
                character === "\r"
            ) &&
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
                row.some(
                    cell =>
                        String(cell)
                            .trim() !== ""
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
        row.some(
            cell =>
                String(cell)
                    .trim() !== ""
        )
    ) {
        rows.push(row);
    }

    return rows;
}

function parseCSV(csvText) {
    const rows =
        parseCSVRows(csvText);

    if (rows.length === 0) {
        return [];
    }

    const headers =
        rows[0].map(
            (header, index) => {
                let cleanedHeader =
                    String(header)
                        .trim();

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

    return rows
        .slice(1)
        .map(values => {
            const opportunity = {};

            headers.forEach(
                (header, index) => {
                    opportunity[header] =
                        values[index] !==
                        undefined
                            ? String(
                                values[
                                    index
                                ]
                            ).trim()
                            : "";
                }
            );

            return opportunity;
        });
}

// ========================================
// PREPARE ACTIVITY RECORDS
// ========================================

function prepareActivities(rows) {
    return rows
        .filter(row => {

            // --------------------------------
            // OPPORTUNITY TYPE
            // --------------------------------

            // Keep Instrument and Consumable.
            // Service is excluded.

            if (
                !isValidOpportunityType(
                    row
                )
            ) {
                return false;
            }

            // --------------------------------
            // DNC ACTIVITIES
            // --------------------------------

            if (
                isDNC(
                    row["Subject"]
                )
            ) {
                return false;
            }

            // --------------------------------
            // PRE-SALES ACTIVITIES
            // --------------------------------

            // Matches Power BI:
            // exclude Pre- and pre-

            if (
                isPreSalesActivity(
                    row["Subject"]
                )
            ) {
                return false;
            }

            // --------------------------------
            // OPPORTUNITY REASONS
            // --------------------------------

            if (
                isExcludedReason(
                    row["Reason"]
                )
            ) {
                return false;
            }

            // --------------------------------
            // RECOGNIZED FAS
            // --------------------------------

            const assigned =
                row["Assigned"];

            if (
                !isDpcrFAS(
                    assigned
                ) &&
                !isFoundationFAS(
                    assigned
                )
            ) {
                return false;
            }

            // --------------------------------
            // OPPORTUNITY ID
            // --------------------------------

            if (
                !String(
                    row[
                        "Opportunity ID"
                    ] || ""
                ).trim()
            ) {
                return false;
            }

            // --------------------------------
            // ACTIVITY DATE
            // --------------------------------

            // Required because Created Date
            // determines which FAS activity
            // is the most recent.

            return (
                getDateInfo(
                    row["Created Date"]
                ) !== null
            );
        })

        .map(row => ({
            ...row,

            // --------------------------------
            // FAS ACTIVITY / DEMO DATE
            // --------------------------------

            _demoDateInfo:
                getDateInfo(
                    row["Created Date"]
                ),

            // Kept for backwards compatibility.
            _dateInfo:
                getDateInfo(
                    row["Created Date"]
                ),

            // --------------------------------
            // FAS TEAM
            // --------------------------------

            _team:
                isDpcrFAS(
                    row["Assigned"]
                )
                    ? "dpcr"
                    : "foundation"
        }));
}

// ========================================
// GROUP BY OPPORTUNITY ID
// ========================================

function groupByOpportunity(
    activities
) {
    const groups =
        new Map();

    activities.forEach(
        activity => {
            const id =
                String(
                    activity[
                        "Opportunity ID"
                    ]
                ).trim();

            if (
                !groups.has(id)
            ) {
                groups.set(
                    id,
                    []
                );
            }

            groups
                .get(id)
                .push(activity);
        }
    );

    return groups;
}

// ========================================
// SELECT MOST RECENT ACTIVITY
// ========================================

function selectMostRecent(
    activities
) {
    if (
        activities.length === 0
    ) {
        return null;
    }

    return activities.reduce(
        (
            latest,
            current
        ) => {

            if (!latest) {
                return current;
            }

            const currentDate =
                current
                    ._demoDateInfo
                    .timestamp;

            const latestDate =
                latest
                    ._demoDateInfo
                    .timestamp;

            if (
                currentDate >
                latestDate
            ) {
                return current;
            }

            // Same-day activity
            // tie-breaker.
            //
            // Activity ID provides stable,
            // repeatable selection only.
            //
            // It does not establish
            // chronological order.

            if (
                currentDate ===
                latestDate
            ) {
                const currentID =
                    String(
                        current[
                            "Activity ID"
                        ] || ""
                    );

                const latestID =
                    String(
                        latest[
                            "Activity ID"
                        ] || ""
                    );

                if (
                    currentID >
                    latestID
                ) {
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
                activity._team ===
                "dpcr"
        );

    const foundationActivities =
        activities.filter(
            activity =>
                activity._team ===
                "foundation"
        );

    const latestActivity =
        selectMostRecent(
            activities
        );

    if (!latestActivity) {
        return null;
    }

    const opportunityType =
        getOpportunityType(
            latestActivity
        );

    // ====================================
    // CONSUMABLE OPPORTUNITIES
    // ====================================

    // Each participating team can
    // receive credit once.
    //
    // Use that team's most recent
    // qualifying activity.

    if (
        opportunityType ===
        "consumable"
    ) {
        if (
            targetTeam === "dpcr"
        ) {
            return selectMostRecent(
                dpcrActivities
            );
        }

        if (
            targetTeam ===
            "foundation"
        ) {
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
        latestActivity[
            "Instrument Type"
        ];

    const hasInstrumentType =
        String(
            instrumentType || ""
        ).trim() !== "";

    if (hasInstrumentType) {

        // QIAcuity instrument:
        // dPCR priority.
        //
        // Non-QIAcuity instrument:
        // Foundation priority.

        const priorityTeam =
            isQIAcuity(
                instrumentType
            )
                ? "dpcr"
                : "foundation";

        const priorityActivities =
            priorityTeam === "dpcr"
                ? dpcrActivities
                : foundationActivities;

        // Priority team receives credit
        // when that team participated.

        if (
            priorityActivities.length >
            0
        ) {
            if (
                targetTeam !==
                priorityTeam
            ) {
                return null;
            }

            return selectMostRecent(
                priorityActivities
            );
        }

        // If the priority team did not
        // participate, credit the team
        // that actually supported it.

        const fallbackTeam =
            priorityTeam === "dpcr"
                ? "foundation"
                : "dpcr";

        if (
            targetTeam !==
            fallbackTeam
        ) {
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

    // Do not assume Foundation.
    //
    // Use the team associated with
    // the most recent qualifying FAS
    // activity.

    if (
        latestActivity._team !==
        targetTeam
    ) {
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
        groupByOpportunity(
            activities
        );

    const selectedOpportunities =
        [];

    groups.forEach(
        opportunityActivities => {

            const selected =
                selectActivityForTeam(
                    opportunityActivities,
                    targetTeam
                );

            if (selected) {
                selectedOpportunities.push({
                    ...selected,

                    // COMMERCIAL DATE:
                    //
                    // Closed:
                    // Won/Lost Date
                    //
                    // Open:
                    // Expected Close Date

                    _commercialDateInfo:
                        getCommercialDateInfo(
                            selected
                        )
                });
            }
        }
    );

    return selectedOpportunities;
}

// ========================================
// KPI CALCULATIONS
// ========================================

function calculateKPIs(
    opportunities
) {
    const results = {
        enabledRevenue: 0,
        openPipeline: 0,
        weightedRevenue: 0,
        wins: 0,
        losses: 0,
        winRate: 0
    };

    opportunities.forEach(
        row => {
            const stage =
                row[
                    "Opportunity Stage"
                ];

            // ----------------------------
            // WON
            // ----------------------------

            if (isWon(stage)) {
                results.enabledRevenue +=
                    parseNumber(
                        row[
                            "Amount (converted)"
                        ]
                    );

                results.wins++;

                return;
            }

            // ----------------------------
            // LOST
            // ----------------------------

            if (isLost(stage)) {
                results.losses++;

                return;
            }

            // ----------------------------
            // OPEN
            // ----------------------------

            if (isOpen(stage)) {
                results.openPipeline +=
                    parseNumber(
                        row[
                            "Amount (converted)"
                        ]
                    );

                results.weightedRevenue +=
                    parseNumber(
                        row[
                            "Expected Revenue (converted)"
                        ]
                    );
            }
        }
    );

    const totalClosed =
        results.wins +
        results.losses;

    results.winRate =
        totalClosed > 0
            ? (
                results.wins /
                totalClosed
            ) * 100
            : 0;

    return results;
}

// ========================================
// COMMERCIAL YEAR FILTER
// ========================================

function populateCommercialYearFilter(
    opportunities
) {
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
            opportunities
                .map(
                    row =>
                        row
                            ._commercialDateInfo
                )
                .filter(
                    dateInfo =>
                        dateInfo !== null
                )
                .map(
                    dateInfo =>
                        dateInfo.year
                )
        )
    ].sort(
        (a, b) => a - b
    );

    yearFilter.innerHTML = "";

    const allYearsOption =
        document.createElement(
            "option"
        );

    allYearsOption.value =
        "all";

    allYearsOption.textContent =
        "All Years";

    yearFilter.appendChild(
        allYearsOption
    );

    years.forEach(year => {
        const option =
            document.createElement(
                "option"
            );

        option.value =
            String(year);

        option.textContent =
            String(year);

        yearFilter.appendChild(
            option
        );
    });

    const availableValues = [
        ...yearFilter.options
    ].map(
        option =>
            option.value
    );

    yearFilter.value =
        availableValues.includes(
            previousSelection
        )
            ? previousSelection
            : "all";
}

// ========================================
// COMBINED COMMERCIAL FILTERS
// ========================================

function getFilteredOpportunities() {
    const yearFilter =
        document.getElementById(
            "demo-year-filter"
        );

    const quarterFilter =
        document.getElementById(
            "demo-quarter-filter"
        );

    const typeFilter =
        document.getElementById(
            "opportunity-type-filter"
        );

    const selectedYear =
        yearFilter
            ? yearFilter.value
            : "all";

    const selectedQuarter =
        quarterFilter
            ? quarterFilter.value
            : "all";

    const selectedType =
        typeFilter
            ? typeFilter.value
            : "all";

    return allOpportunities.filter(
        row => {

            const commercialDate =
                row
                    ._commercialDateInfo;

            const matchesYear =
                selectedYear ===
                "all" ||
                (
                    commercialDate !==
                        null &&
                    String(
                        commercialDate
                            .year
                    ) ===
                        selectedYear
                );

            const matchesQuarter =
                selectedQuarter ===
                "all" ||
                (
                    commercialDate !==
                        null &&
                    commercialDate
                        .quarter ===
                        selectedQuarter
                );

            const matchesType =
                selectedType ===
                "all" ||
                getOpportunityType(
                    row
                ) === selectedType;

            return (
                matchesYear &&
                matchesQuarter &&
                matchesType
            );
        }
    );
}

// ========================================
// DISPLAY KPI RESULTS
// ========================================

function displayKPIs(
    opportunities
) {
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

    const results =
        calculateKPIs(
            opportunities
        );

    enabledRevenueElement
        .textContent =
        formatCurrency(
            results
                .enabledRevenue
        );

    openPipelineElement
        .textContent =
        formatCurrency(
            results
                .openPipeline
        );

    weightedRevenueElement
        .textContent =
        formatCurrency(
            results
                .weightedRevenue
        );

    winRateElement
        .textContent =
        results
            .winRate
            .toFixed(1) +
        "%";

    console.log(
        "Commercially filtered opportunities:",
        opportunities.length
    );

    console.log(
        "Enabled Revenue:",
        results.enabledRevenue
    );

    console.log(
        "Open Pipeline:",
        results.openPipeline
    );

    console.log(
        "Weighted Revenue:",
        results.weightedRevenue
    );

    console.log(
        "Wins:",
        results.wins
    );

    console.log(
        "Losses:",
        results.losses
    );

    console.log(
        "WIN%:",
        results.winRate
    );
}

// ========================================
// REFRESH DASHBOARD
// ========================================

function refreshDashboard() {
    const filteredOpportunities =
        getFilteredOpportunities();

    displayKPIs(
        filteredOpportunities
    );
}

// ========================================
// LOAD SALESFORCE DATA
// ========================================

async function loadOpportunityData() {
    try {
        const response =
            await fetch(
                "./data/opportunities.csv",
                {
                    cache:
                        "no-store"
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
            parseCSV(
                csvText
            );

        if (
            importedOpportunities
                .length === 0
        ) {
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
            "Opportunity Won/Lost Date",
            "Close Date",
            "Reason",
            "Amount (converted)",
            "Expected Revenue (converted)"
        ];

        const missingColumns =
            requiredColumns.filter(
                column =>
                    !Object.prototype
                        .hasOwnProperty
                        .call(
                            importedOpportunities[
                                0
                            ],
                            column
                        )
            );

        if (
            missingColumns.length >
            0
        ) {
            throw new Error(
                "Missing CSV columns: " +
                missingColumns.join(
                    ", "
                )
            );
        }

        // ====================================
        // PREPARE FAS ACTIVITIES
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

        const missingCommercialDates =
            allOpportunities.filter(
                row =>
                    row
                        ._commercialDateInfo ===
                    null
            ).length;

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

        console.log(
            "Opportunities without a commercial reporting date:",
            missingCommercialDates
        );

        if (
            allOpportunities.length ===
            0
        ) {
            throw new Error(
                "No opportunities matched the dPCR FAS attribution rules."
            );
        }

        // ====================================
        // POPULATE COMMERCIAL YEAR FILTER
        // ====================================

        populateCommercialYearFilter(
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
                document
                    .getElementById(
                        id
                    );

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
    const commercialYearFilter =
        document.getElementById(
            "demo-year-filter"
        );

    const commercialQuarterFilter =
        document.getElementById(
            "demo-quarter-filter"
        );

    const opportunityTypeFilter =
        document.getElementById(
            "opportunity-type-filter"
        );

    if (commercialYearFilter) {
        commercialYearFilter
            .addEventListener(
                "change",
                refreshDashboard
            );
    }

    if (commercialQuarterFilter) {
        commercialQuarterFilter
            .addEventListener(
                "change",
                refreshDashboard
            );
    }

    if (opportunityTypeFilter) {
        opportunityTypeFilter
            .addEventListener(
                "change",
                refreshDashboard
            );
    }

    loadOpportunityData();
}

// ========================================
// START DASHBOARD
// ========================================

if (
    document.readyState ===
    "loading"
) {
    document.addEventListener(
        "DOMContentLoaded",
        initializeDashboard
    );
} else {
    initializeDashboard();
}

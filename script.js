// ========================================
// dPCR FAS DASHBOARD
// TEMPORARY CLIENT-SIDE PASSWORD GATE
// ========================================

let allOpportunities = [];
let dashboardInitialized = false;

// ========================================
// PASSWORD AUTHENTICATION
// ========================================

// SHA-256 hash only.
// The actual password is NOT stored in this file.
const DASHBOARD_PASSWORD_HASH =
    "7559cf768e8ae8ec47c9260a786c244ea1455177e4a359d755b946ef0a4a26a6";

async function sha256(text) {
    const data =
        new TextEncoder().encode(text);

    const hashBuffer =
        await crypto.subtle.digest(
            "SHA-256",
            data
        );

    return [...new Uint8Array(hashBuffer)]
        .map(byte =>
            byte
                .toString(16)
                .padStart(2, "0")
        )
        .join("");
}

async function handleLogin(event) {
    event.preventDefault();

    const passwordInput =
        document.getElementById(
            "dashboard-password"
        );

    const loginError =
        document.getElementById(
            "login-error"
        );

    const loginScreen =
        document.getElementById(
            "login-screen"
        );

    const dashboardContent =
        document.getElementById(
            "dashboard-content"
        );

    if (
        !passwordInput ||
        !loginScreen ||
        !dashboardContent
    ) {
        console.error(
            "Login elements are missing from index.html."
        );
        return;
    }

    const enteredPassword =
        passwordInput.value;

    const enteredHash =
        await sha256(
            enteredPassword
        );

    if (
        enteredHash ===
        DASHBOARD_PASSWORD_HASH
    ) {
        // Clear password from the input.
        passwordInput.value = "";

        if (loginError) {
            loginError.hidden = true;
        }

        // Hide login and reveal dashboard.
        loginScreen.hidden = true;
        dashboardContent.hidden = false;

        // Only now initialize the dashboard
        // and request opportunities.csv.
        if (!dashboardInitialized) {
            dashboardInitialized = true;
            initializeDashboard();
        }

    } else {
        passwordInput.value = "";

        if (loginError) {
            loginError.hidden = false;
        }

        passwordInput.focus();
    }
}

function initializeLogin() {
    const loginForm =
        document.getElementById(
            "login-form"
        );

    const passwordInput =
        document.getElementById(
            "dashboard-password"
        );

    if (!loginForm) {
        console.error(
            "Login form is missing from index.html."
        );
        return;
    }

    loginForm.addEventListener(
        "submit",
        handleLogin
    );

    if (passwordInput) {
        passwordInput.focus();
    }
}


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

const dpcrFASNames =
    new Set(
        dpcrFASTeam.map(
            normalizeFASName
        )
    );

const foundationFASNames =
    new Set(
        foundationFASTeam.map(
            normalizeFASName
        )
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

const qiacuityInstruments =
    new Set([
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
    const type =
        getOpportunityType(row);

    return (
        type === "instrument" ||
        type === "consumable"
    );
}


// ========================================
// EXCLUSIONS
// ========================================

// DNC remains case-sensitive.
function isDNC(subject) {
    return String(subject || "")
        .includes("DNC");
}

// Matches Power BI:
// exclude Pre- and pre-
function isPreSalesActivity(subject) {
    const value =
        String(subject || "");

    return (
        value.includes("Pre-") ||
        value.includes("pre-")
    );
}

const excludedReasons =
    new Set([
        "Business Closure",
        "Business Closure or Contact Lost",
        "Lost or No Funding",
        "Rejected - no funding"
    ]);

function isExcludedReason(reason) {
    return excludedReasons.has(
        String(reason || "")
            .trim()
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
        normalizeStage(stage) ===
        "lost"
    );
}

function isClosed(stage) {
    return (
        isWon(stage) ||
        isLost(stage)
    );
}

const openStages =
    new Set([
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

    const usMatch =
        value.match(
            /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s|$)/
        );

    const isoMatch =
        value.match(
            /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]|$)/
        );

    if (usMatch) {
        month =
            Number(usMatch[1]);

        day =
            Number(usMatch[2]);

        year =
            Number(usMatch[3]);

    } else if (isoMatch) {
        year =
            Number(isoMatch[1]);

        month =
            Number(isoMatch[2]);

        day =
            Number(isoMatch[3]);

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


// Closed opportunities:
// Opportunity Won/Lost Date.
//
// Fallback:
// Close Date.
//
// Open opportunities:
// Close Date = expected close date.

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
                                values[index]
                            ).trim()
                            : "";
                }
            );

            return opportunity;
        });
}


// ========================================
// PREPARE FAS ACTIVITIES
// ========================================

function prepareActivities(rows) {
    return rows

        .filter(row => {
            if (
                !isValidOpportunityType(
                    row
                )
            ) {
                return false;
            }

            if (
                isDNC(
                    row["Subject"]
                )
            ) {
                return false;
            }

            if (
                isPreSalesActivity(
                    row["Subject"]
                )
            ) {
                return false;
            }

            if (
                isExcludedReason(
                    row["Reason"]
                )
            ) {
                return false;
            }

            const assigned =
                row["Assigned"];

            if (
                !isDpcrFAS(assigned) &&
                !isFoundationFAS(assigned)
            ) {
                return false;
            }

            if (
                !String(
                    row[
                        "Opportunity ID"
                    ] || ""
                ).trim()
            ) {
                return false;
            }

            return (
                getDateInfo(
                    row["Created Date"]
                ) !== null
            );
        })

        .map(row => ({
            ...row,

            _demoDateInfo:
                getDateInfo(
                    row["Created Date"]
                ),

            _team:
                isDpcrFAS(
                    row["Assigned"]
                )
                    ? "dpcr"
                    : "foundation"
        }));
}


// ========================================
// GROUP BY OPPORTUNITY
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

            if (!groups.has(id)) {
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
// MOST RECENT ACTIVITY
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

    // Consumables:
    // each supporting team can receive
    // one instance of credit.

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

    // Instrument opportunities.

    const instrumentType =
        latestActivity[
            "Instrument Type"
        ];

    const hasInstrumentType =
        String(
            instrumentType || ""
        ).trim() !== "";

    if (hasInstrumentType) {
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

        if (
            priorityActivities.length >
            0
        ) {
            return (
                targetTeam ===
                priorityTeam
            )
                ? selectMostRecent(
                    priorityActivities
                )
                : null;
        }

        // Priority team did not participate.
        // Supporting team keeps credit.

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

    // Missing instrument type.

    return (
        latestActivity._team ===
        targetTeam
    )
        ? latestActivity
        : null;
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
// FILTER HELPERS
// ========================================

function getSelectValue(id) {
    const element =
        document.getElementById(id);

    return element
        ? element.value
        : "all";
}

function matchesPeriod(
    dateInfo,
    selectedYear,
    selectedQuarter
) {
    const matchesYear =
        selectedYear === "all" ||
        (
            dateInfo !== null &&
            String(dateInfo.year) ===
                selectedYear
        );

    const matchesQuarter =
        selectedQuarter === "all" ||
        (
            dateInfo !== null &&
            dateInfo.quarter ===
                selectedQuarter
        );

    return (
        matchesYear &&
        matchesQuarter
    );
}

function matchesOpportunityType(row) {
    const selectedType =
        getSelectValue(
            "opportunity-type-filter"
        );

    return (
        selectedType === "all" ||
        getOpportunityType(row) ===
            selectedType
    );
}


// ========================================
// CLOSED OPPORTUNITIES
// ========================================

function getFilteredClosedOpportunities() {
    const selectedYear =
        getSelectValue(
            "closed-year-filter"
        );

    const selectedQuarter =
        getSelectValue(
            "closed-quarter-filter"
        );

    return allOpportunities.filter(
        row =>
            isClosed(
                row[
                    "Opportunity Stage"
                ]
            ) &&
            matchesOpportunityType(
                row
            ) &&
            matchesPeriod(
                row._commercialDateInfo,
                selectedYear,
                selectedQuarter
            )
    );
}

function calculateClosedKPIs(
    opportunities
) {
    let enabledRevenue = 0;
    let wins = 0;
    let losses = 0;

    opportunities.forEach(
        row => {
            const stage =
                row[
                    "Opportunity Stage"
                ];

            if (isWon(stage)) {
                enabledRevenue +=
                    parseNumber(
                        row[
                            "Amount (converted)"
                        ]
                    );

                wins++;

            } else if (
                isLost(stage)
            ) {
                losses++;
            }
        }
    );

    const totalClosed =
        wins + losses;

    return {
        enabledRevenue,
        wins,
        losses,

        winRate:
            totalClosed > 0
                ? (
                    wins /
                    totalClosed
                ) * 100
                : 0
    };
}

function refreshClosedSection() {
    const opportunities =
        getFilteredClosedOpportunities();

    const results =
        calculateClosedKPIs(
            opportunities
        );

    setText(
        "enabled-revenue",
        formatCurrency(
            results.enabledRevenue
        )
    );

    setText(
        "win-rate",
        results.winRate
            .toFixed(1) +
            "%"
    );

    console.log(
        "--- CLOSED OPPORTUNITIES ---"
    );

    console.log(
        "Closed opportunities:",
        opportunities.length
    );

    console.log(
        "Enabled Revenue:",
        results.enabledRevenue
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
// OPEN OPPORTUNITIES
// ========================================

function getFilteredOpenOpportunities() {
    const selectedYear =
        getSelectValue(
            "open-year-filter"
        );

    const selectedQuarter =
        getSelectValue(
            "open-quarter-filter"
        );

    return allOpportunities.filter(
        row =>
            isOpen(
                row[
                    "Opportunity Stage"
                ]
            ) &&
            matchesOpportunityType(
                row
            ) &&
            matchesPeriod(
                row._commercialDateInfo,
                selectedYear,
                selectedQuarter
            )
    );
}

function calculateOpenKPIs(
    opportunities
) {
    let openPipeline = 0;
    let weightedRevenue = 0;

    opportunities.forEach(
        row => {
            openPipeline +=
                parseNumber(
                    row[
                        "Amount (converted)"
                    ]
                );

            weightedRevenue +=
                parseNumber(
                    row[
                        "Expected Revenue (converted)"
                    ]
                );
        }
    );

    return {
        openPipeline,
        weightedRevenue
    };
}

function refreshOpenSection() {
    const opportunities =
        getFilteredOpenOpportunities();

    const results =
        calculateOpenKPIs(
            opportunities
        );

    setText(
        "open-pipeline",
        formatCurrency(
            results.openPipeline
        )
    );

    setText(
        "weighted-revenue",
        formatCurrency(
            results.weightedRevenue
        )
    );

    console.log(
        "--- OPEN OPPORTUNITIES ---"
    );

    console.log(
        "Open opportunities:",
        opportunities.length
    );

    console.log(
        "Open Pipeline:",
        results.openPipeline
    );

    console.log(
        "Weighted Revenue:",
        results.weightedRevenue
    );
}


// ========================================
// DISPLAY HELPERS
// ========================================

function setText(id, text) {
    const element =
        document.getElementById(id);

    if (!element) {
        throw new Error(
            "Missing element in index.html: " +
            id
        );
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

function populateYearFilter(
    filterId,
    opportunities
) {
    const yearFilter =
        document.getElementById(
            filterId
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
        (a, b) =>
            a - b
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

    years.forEach(
        year => {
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
        }
    );

    const availableValues =
        [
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
// LOAD SALESFORCE DATA
// ========================================

async function loadOpportunityData() {
    try {
        // IMPORTANT:
        // This fetch occurs only after
        // successful password entry.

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
            importedOpportunities.length ===
            0
        ) {
            throw new Error(
                "The opportunity CSV contains no data rows."
            );
        }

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
                            importedOpportunities[0],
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

        const validActivities =
            prepareActivities(
                importedOpportunities
            );

        allOpportunities =
            deduplicateOpportunities(
                validActivities,
                "dpcr"
            );

        if (
            allOpportunities.length ===
            0
        ) {
            throw new Error(
                "No opportunities matched the dPCR FAS attribution rules."
            );
        }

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

        // Closed year options.
        populateYearFilter(
            "closed-year-filter",

            allOpportunities.filter(
                row =>
                    isClosed(
                        row[
                            "Opportunity Stage"
                        ]
                    )
            )
        );

        // Open expected-close year options.
        populateYearFilter(
            "open-year-filter",

            allOpportunities.filter(
                row =>
                    isOpen(
                        row[
                            "Opportunity Stage"
                        ]
                    )
            )
        );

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
            "win-rate",
            "open-pipeline",
            "weighted-revenue"
        ].forEach(
            id => {
                const element =
                    document.getElementById(
                        id
                    );

                if (element) {
                    element.textContent =
                        errorMessage;
                }
            }
        );
    }
}


// ========================================
// DASHBOARD INITIALIZATION
// ========================================

function addChangeListener(
    id,
    handler
) {
    const element =
        document.getElementById(id);

    if (element) {
        element.addEventListener(
            "change",
            handler
        );
    }
}

function initializeDashboard() {
    // Shared Opportunity Type.
    addChangeListener(
        "opportunity-type-filter",
        refreshDashboard
    );

    // Closed section.
    addChangeListener(
        "closed-year-filter",
        refreshClosedSection
    );

    addChangeListener(
        "closed-quarter-filter",
        refreshClosedSection
    );

    // Open section.
    addChangeListener(
        "open-year-filter",
        refreshOpenSection
    );

    addChangeListener(
        "open-quarter-filter",
        refreshOpenSection
    );

    // CSV loads only after authentication.
    loadOpportunityData();
}


// ========================================
// START LOGIN ONLY
// ========================================

// IMPORTANT:
// initializeDashboard() is intentionally
// NOT called here.
//
// On initial page load, only the login
// interface is initialized.

if (
    document.readyState ===
    "loading"
) {
    document.addEventListener(
        "DOMContentLoaded",
        initializeLogin
    );
} else {
    initializeLogin();
}

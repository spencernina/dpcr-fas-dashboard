// ========================================
// dPCR FAS DASHBOARD
// ========================================

// Stores dPCR FAS opportunities after CSV loads
let allOpportunities = [];


// ========================================
// dPCR FAS TEAM DEFINITION
// ========================================

const dpcrFASTeam = [
    "Yotam Blech-Hermoni",
    "Zacharia Belgacem",
    "Daniel Yu",
    "Julia Adams",
    "Michael Bushe",
    "Nicole Rubin Romero"
];

// Standardize names for comparison
function normalizeFASName(name) {
    return String(name || "")
        .trim()
        .toLowerCase()
        .replace(/[-–—]/g, " ")
        .replace(/\s+/g, " ");
}

// Determines whether Assigned belongs to dPCR FAS
function isDpcrFAS(assigned) {
    const normalizedAssigned =
        normalizeFASName(assigned);

    return dpcrFASTeam.some(name =>
        normalizeFASName(name) === normalizedAssigned
    );
}


// ========================================
// OPPORTUNITY STAGE RULES
// ========================================

// Both Order and Order Partially Won count as wins
function isWon(stage) {
    const value = String(stage || "")
        .trim()
        .toLowerCase();

    return (
        value === "order" ||
        value === "order partially won"
    );
}

// Open funnel stages
function isOpen(stage) {
    const value = String(stage || "")
        .trim()
        .toLowerCase();

    return [
        "universe",
        "above the funnel",
        "enter the funnel",
        "mid funnel",
        "best few - upside",
        "best few - forecastable"
    ].includes(value);
}

// Lost opportunities
function isLost(stage) {
    const value = String(stage || "")
        .trim()
        .toLowerCase();

    return value === "lost";
}


// ========================================
// DATE HELPERS
// ========================================

// Reads Salesforce dates and derives year/quarter
function getDateInfo(dateValue) {
    if (!dateValue) {
        return null;
    }

    const value = String(dateValue).trim();

    // Handles M/D/YYYY or MM/DD/YYYY
    const match = value.match(
        /^(\d{1,2})\/(\d{1,2})\/(\d{4})/
    );

    if (match) {
        const month = Number(match[1]);
        const day = Number(match[2]);
        const year = Number(match[3]);

        const date = new Date(year, month - 1, day);

        if (
            date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day
        ) {
            return {
                year: year,
                month: month,
                day: day,
                quarter: "Q" + Math.ceil(month / 3)
            };
        }

        return null;
    }

    // Handles YYYY-MM-DD
    const isoMatch = value.match(
        /^(\d{4})-(\d{1,2})-(\d{1,2})/
    );

    if (isoMatch) {
        const year = Number(isoMatch[1]);
        const month = Number(isoMatch[2]);
        const day = Number(isoMatch[3]);

        const date = new Date(year, month - 1, day);

        if (
            date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day
        ) {
            return {
                year: year,
                month: month,
                day: day,
                quarter: "Q" + Math.ceil(month / 3)
            };
        }
    }

    return null;
}


// ========================================
// NUMBER HELPERS
// ========================================

// Converts Salesforce currency text to numbers
function parseNumber(value) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return 0;
    }

    const originalValue = String(value).trim();

    const isNegative =
        originalValue.startsWith("(") &&
        originalValue.endsWith(")");

    const cleanedValue =
        originalValue.replace(/[$,\s()]/g, "");

    const number = Number(cleanedValue);

    if (!Number.isFinite(number)) {
        return 0;
    }

    return isNegative ? -number : number;
}

// Formats values as USD
function formatCurrency(value) {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0
    }).format(value);
}


// ========================================
// KPI CALCULATIONS
// ========================================

// Enabled Revenue:
// Amount (converted) for won opportunities
function calculateEnabledRevenue(opportunities) {
    return opportunities
        .filter(row =>
            isWon(row["Opportunity Stage"])
        )
        .reduce((total, row) => {
            return total +
                parseNumber(row["Amount (converted)"]);
        }, 0);
}

// Open Pipeline:
// Amount (converted) for open opportunities
function calculateOpenPipeline(opportunities) {
    return opportunities
        .filter(row =>
            isOpen(row["Opportunity Stage"])
        )
        .reduce((total, row) => {
            return total +
                parseNumber(row["Amount (converted)"]);
        }, 0);
}

// Weighted Revenue:
// Expected Revenue (converted) for open opportunities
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

// WIN%:
// Won opportunities divided by all closed opportunities
function calculateWinRate(opportunities) {
    const wins = opportunities.filter(row =>
        isWon(row["Opportunity Stage"])
    ).length;

    const losses = opportunities.filter(row =>
        isLost(row["Opportunity Stage"])
    ).length;

    const totalClosed = wins + losses;

    if (totalClosed === 0) {
        return 0;
    }

    return (wins / totalClosed) * 100;
}


// ========================================
// CSV PARSER
// ========================================

// Handles quoted commas, quotation marks,
// and line breaks inside CSV fields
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

// Converts CSV rows into JavaScript objects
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
// DEMO YEAR FILTER
// ========================================

// Populates Demo Year from Created Date
function populateDemoYearFilter(opportunities) {
    const yearFilter =
        document.getElementById(
            "demo-year-filter"
        );

    if (!yearFilter) {
        return;
    }

    const years = [
        ...new Set(
            opportunities
                .map(row =>
                    getDateInfo(row["Created Date"])
                )
                .filter(dateInfo =>
                    dateInfo !== null
                )
                .map(dateInfo =>
                    dateInfo.year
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
}


// Returns opportunities matching selected Demo Year
function getFilteredOpportunities() {
    const yearFilter =
        document.getElementById(
            "demo-year-filter"
        );

    if (
        !yearFilter ||
        yearFilter.value === "all"
    ) {
        return allOpportunities;
    }

    const selectedYear = yearFilter.value;

    return allOpportunities.filter(row => {
        const dateInfo =
            getDateInfo(row["Created Date"]);

        return (
            dateInfo !== null &&
            String(dateInfo.year) === selectedYear
        );
    });
}


// ========================================
// DISPLAY RESULTS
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
            "One or more KPI elements are missing " +
            "from index.html."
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
        "Filtered dPCR opportunities:",
        opportunities.length
    );

    console.log("Enabled Revenue:", enabledRevenue);
    console.log("Open Pipeline:", openPipeline);
    console.log("Weighted Revenue:", weightedRevenue);
    console.log("WIN%:", winRate);
}


// Recalculates KPIs when Demo Year changes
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
                "Could not load opportunities.csv. " +
                "HTTP status: " +
                response.status
            );
        }

        const csvText = await response.text();

        // Read the complete Salesforce export
        const importedOpportunities =
            parseCSV(csvText);

        if (importedOpportunities.length === 0) {
            throw new Error(
                "The opportunity CSV contains no data rows."
            );
        }

        const requiredColumns = [
            "Assigned",
            "Created Date",
            "Opportunity Stage",
            "Amount (converted)",
            "Expected Revenue (converted)"
        ];

        const missingColumns =
            requiredColumns.filter(column =>
                !Object.prototype.hasOwnProperty.call(
                    importedOpportunities[0],
                    column
                )
            );

        if (missingColumns.length > 0) {
            throw new Error(
                "Missing CSV columns: " +
                missingColumns.join(", ")
            );
        }

        // Keep only dedicated dPCR FAS opportunities
        allOpportunities =
            importedOpportunities.filter(row =>
                isDpcrFAS(row["Assigned"])
            );

        console.log(
            "Total Salesforce rows:",
            importedOpportunities.length
        );

        console.log(
            "Dedicated dPCR FAS rows:",
            allOpportunities.length
        );

        if (allOpportunities.length === 0) {
            throw new Error(
                "No opportunities matched the dPCR FAS team. " +
                "Check the Assigned names in Salesforce."
            );
        }

        // Populate Demo Year from dPCR opportunities only
        populateDemoYearFilter(allOpportunities);

        // Calculate and display the KPIs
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
// FILTER EVENT
// ========================================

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


// Start the dashboard
loadOpportunityData();

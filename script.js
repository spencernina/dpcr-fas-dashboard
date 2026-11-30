// ========================================
// dPCR FAS DASHBOARD
// ========================================

// Stores the opportunity data after the CSV loads
let allOpportunities = [];


// ========================================
// OPPORTUNITY STAGE RULES
// ========================================

// Order and Order Partially Won both count as wins
function isWon(stage) {
    const value = String(stage || "")
        .trim()
        .toLowerCase();

    return (
        value === "order" ||
        value === "order partially won"
    );
}


// These stages count as open pipeline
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


// Lost opportunities count as closed losses
function isLost(stage) {
    const value = String(stage || "")
        .trim()
        .toLowerCase();

    return value === "lost";
}


// ========================================
// DATE HELPERS
// ========================================

// Reads dates such as 11/23/2026
function parseDashboardDate(dateValue) {
    if (!dateValue) {
        return null;
    }

    const value = String(dateValue).trim();

    // Handles M/D/YYYY and MM/DD/YYYY
    const parts = value.split("/");

    if (parts.length === 3) {
        const month = Number(parts[0]);
        const day = Number(parts[1]);
        const year = Number(parts[2]);

        const validMonth =
            Number.isInteger(month) &&
            month >= 1 &&
            month <= 12;

        const validDay =
            Number.isInteger(day) &&
            day >= 1 &&
            day <= 31;

        const validYear =
            Number.isInteger(year) &&
            year >= 1900 &&
            year <= 2100;

        if (validMonth && validDay && validYear) {
            return {
                year: year,
                month: month,
                day: day,
                quarter: "Q" + Math.ceil(month / 3)
            };
        }
    }

    // Fallback for other valid date formats
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    const month = date.getMonth() + 1;

    return {
        year: date.getFullYear(),
        month: month,
        day: date.getDate(),
        quarter: "Q" + Math.ceil(month / 3)
    };
}


// Returns year and quarter for a date
function getDateInfo(dateValue) {
    return parseDashboardDate(dateValue);
}


// ========================================
// NUMBER HELPERS
// ========================================

// Converts Salesforce currency text into a number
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


// Formats a number as US dollars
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
// Amount (converted) for Order and Order Partially Won
function calculateEnabledRevenue(opportunities) {
    return opportunities
        .filter(row =>
            isWon(row["Opportunity Stage"])
        )
        .reduce((total, row) => {
            return (
                total +
                parseNumber(row["Amount (converted)"])
            );
        }, 0);
}


// Open Pipeline:
// Amount (converted) for open funnel stages
function calculateOpenPipeline(opportunities) {
    return opportunities
        .filter(row =>
            isOpen(row["Opportunity Stage"])
        )
        .reduce((total, row) => {
            return (
                total +
                parseNumber(row["Amount (converted)"])
            );
        }, 0);
}


// Weighted Revenue:
// Expected Revenue (converted) for open funnel stages
function calculateWeightedRevenue(opportunities) {
    return opportunities
        .filter(row =>
            isOpen(row["Opportunity Stage"])
        )
        .reduce((total, row) => {
            return (
                total +
                parseNumber(
                    row["Expected Revenue (converted)"]
                )
            );
        }, 0);
}


// WIN%:
// Wins divided by wins plus losses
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

            // Removes a hidden Excel character
            // from the first header when present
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

    // Clears the dropdown before adding options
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


// Returns opportunities matching Demo Year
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
        "Filtered opportunities:",
        opportunities.length
    );

    console.log("Enabled Revenue:", enabledRevenue);
    console.log("Open Pipeline:", openPipeline);
    console.log("Weighted Revenue:", weightedRevenue);
    console.log("WIN%:", winRate);
}


// Recalculates KPIs using current filters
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

        allOpportunities = parseCSV(csvText);

        if (allOpportunities.length === 0) {
            throw new Error(
                "The opportunity CSV contains " +
                "no data rows."
            );
        }

        const requiredColumns = [
            "Created Date",
            "Opportunity Stage",
            "Amount (converted)",
            "Expected Revenue (converted)"
        ];

        const missingColumns =
            requiredColumns.filter(column =>
                !Object.prototype.hasOwnProperty.call(
                    allOpportunities[0],
                    column
                )
            );

        if (missingColumns.length > 0) {
            throw new Error(
                "Missing CSV columns: " +
                missingColumns.join(", ")
            );
        }

        populateDemoYearFilter(
            allOpportunities
        );

        refreshDashboard();

        console.log(
            "Total opportunities loaded:",
            allOpportunities.length
        );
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

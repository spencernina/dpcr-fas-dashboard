// ========================================
// dPCR FAS DASHBOARD
// ========================================


// ========================================
// OPPORTUNITY STAGE RULES
// ========================================

// Order and Order Partially Won both count as wins
function isWon(stage) {
    const value = String(stage || "").trim().toLowerCase();

    return value === "order" ||
           value === "order partially won";
}


// These stages count as open pipeline
function isOpen(stage) {
    const value = String(stage || "").trim().toLowerCase();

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
    const value = String(stage || "").trim().toLowerCase();

    return value === "lost";
}

// ========================================
// DATE HELPERS
// ========================================

function getDateInfo(dateValue) {
    if (!dateValue) {
        return null;
    }

    const date = new Date(dateValue);

    if (isNaN(date.getTime())) {
        return null;
    }

    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const quarter = "Q" + Math.ceil(month / 3);

    return {
        year: year,
        quarter: quarter
    };
}

// ========================================
// NUMBER FORMATTING
// ========================================

// Converts Salesforce currency text into a number
function parseNumber(value) {
    if (value === null || value === undefined || value === "") {
        return 0;
    }

    const originalValue = String(value).trim();
    const isNegative =
        originalValue.startsWith("(") &&
        originalValue.endsWith(")");

    const cleanedValue = originalValue.replace(/[$,\s()]/g, "");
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
        .filter(row => isWon(row["Opportunity Stage"]))
        .reduce((total, row) => {
            return total +
                parseNumber(row["Amount (converted)"]);
        }, 0);
}


// Open Pipeline:
// Amount (converted) for open funnel stages
function calculateOpenPipeline(opportunities) {
    return opportunities
        .filter(row => isOpen(row["Opportunity Stage"]))
        .reduce((total, row) => {
            return total +
                parseNumber(row["Amount (converted)"]);
        }, 0);
}


// Weighted Revenue:
// Expected Revenue (converted) for open funnel stages
function calculateWeightedRevenue(opportunities) {
    return opportunities
        .filter(row => isOpen(row["Opportunity Stage"]))
        .reduce((total, row) => {
            return total +
                parseNumber(
                    row["Expected Revenue (converted)"]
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

// Converts CSV text into rows and columns.
// Handles quoted commas, quotation marks, and line breaks.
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

            if (row.some(cell => cell.trim() !== "")) {
                rows.push(row);
            }

            row = [];
        } else {
            value += character;
        }
    }

    row.push(value);

    if (row.some(cell => cell.trim() !== "")) {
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

    const headers = rows[0].map((header, index) => {
        let cleanedHeader = header.trim();

        // Removes a hidden character sometimes added by Excel
        if (index === 0) {
            cleanedHeader =
                cleanedHeader.replace(/^\uFEFF/, "");
        }

        return cleanedHeader;
    });

    return rows.slice(1).map(values => {
        const opportunity = {};

        headers.forEach((header, index) => {
            opportunity[header] =
                values[index] !== undefined
                    ? values[index].trim()
                    : "";
        });

        return opportunity;
    });
}


// ========================================
// DISPLAY RESULTS
// ========================================

function displayKPIs(results) {
    const enabledRevenueElement =
        document.getElementById("enabled-revenue");

    const openPipelineElement =
        document.getElementById("open-pipeline");

    const weightedRevenueElement =
        document.getElementById("weighted-revenue");

    const winRateElement =
        document.getElementById("win-rate");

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

    enabledRevenueElement.textContent =
        formatCurrency(results.enabledRevenue);

    openPipelineElement.textContent =
        formatCurrency(results.openPipeline);

    weightedRevenueElement.textContent =
        formatCurrency(results.weightedRevenue);

    winRateElement.textContent =
        results.winRate.toFixed(1) + "%";
}


// ========================================
// LOAD SALESFORCE DATA
// ========================================
function populateDemoYearFilter(opportunities) {
    const yearFilter =
        document.getElementById("demo-year-filter");

    if (!yearFilter) {
    return;
}

// Remember the year currently selected
const selectedYear = yearFilter.value;

yearFilter.innerHTML =
    '<option value="all">All Years</option>';

    const years = [
        ...new Set(
            opportunities
                .map(row => getDateInfo(row["Created Date"]))
                .filter(dateInfo => dateInfo !== null)
                .map(dateInfo => dateInfo.year)
        )
    ].sort((a, b) => a - b);

    years.forEach(year => {
        const option = document.createElement("option");
        option.value = year;
        option.textContent = year;
        yearFilter.appendChild(option);
    });
// Restore the selected year after rebuilding the dropdown
if (
    selectedYear !== "all" &&
    years.includes(Number(selectedYear))
) {
    yearFilter.value = selectedYear;
}

    async function loadOpportunityData() {
    try {
        const response = await fetch(
            "./data/opportunities.csv",
            { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error(
                "Could not load opportunities.csv. " +
                "HTTP status: " +
                response.status
            );
        }

        const csvText = await response.text();
        const opportunities = parseCSV(csvText);
        populateDemoYearFilter(opportunities);

        if (opportunities.length === 0) {
            throw new Error(
                "The opportunity CSV contains no data rows."
            );
        }

        const requiredColumns = [
            "Opportunity Stage",
            "Amount (converted)",
            "Expected Revenue (converted)"
        ];

        const missingColumns = requiredColumns.filter(column =>
            !Object.prototype.hasOwnProperty.call(
                opportunities[0],
                column
            )
        );

        if (missingColumns.length > 0) {
            throw new Error(
                "Missing CSV columns: " +
                missingColumns.join(", ")
            );
        }

        const demoYearFilter =
    document.getElementById("demo-year-filter");

let filteredOpportunities = opportunities;

if (
    demoYearFilter &&
    demoYearFilter.value !== "all"
) {
    filteredOpportunities = opportunities.filter(row => {
        const dateInfo =
            getDateInfo(row["Created Date"]);

        return dateInfo &&
            String(dateInfo.year) ===
            demoYearFilter.value;
    });
}
        const results = {
            enabledRevenue:
                calculateEnabledRevenue(filteredOpportunities),

            openPipeline:
                calculateOpenPipeline(filteredOpportunities),

            weightedRevenue:
                calculateWeightedRevenue(filteredOpportunities),

            winRate:
                calculateWinRate(filteredOpportunities)
        };

        displayKPIs(results);

        console.log(
            "Opportunities loaded:",
            opportunities.length
        );

        console.log("Dashboard results:", results);

    } catch (error) {
        console.error("Dashboard data error:", error);

        const errorMessage =
            "Data error. Check the browser Console.";

        const elementIds = [
            "enabled-revenue",
            "open-pipeline",
            "weighted-revenue",
            "win-rate"
        ];

        elementIds.forEach(id => {
            const element = document.getElementById(id);

            if (element) {
                element.textContent = errorMessage;
            }
        });
    }
}


// Start the dashboard
loadOpportunityData();

// Refresh the dashboard when Demo Year changes
const demoYearFilter =
    document.getElementById("demo-year-filter");

if (demoYearFilter) {
    demoYearFilter.addEventListener("change", () => {
        loadOpportunityData();
    });
}

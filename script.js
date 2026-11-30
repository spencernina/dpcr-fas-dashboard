// dPCR FAS Dashboard
// KPI calculations will go here
// ========================================
// OPPORTUNITY CALCULATIONS
// ========================================
// Determines whether an opportunity is still open pipeline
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
// Determines whether an opportunity was lost
function isLost(stage) {
    const value = String(stage || "").trim().toLowerCase();

    return value === "lost";
}
// ========================================
// ENABLED REVENUE
// ========================================

// Adds the Amount for all won opportunities
function calculateEnabledRevenue(opportunities) {
    return opportunities
        .filter(row => isWon(row.["Opportunity Stage"]))
        .reduce((total, row) => {
            return total + parseNumber(row["Amount (converted)"]);
        }, 0);
}
// ========================================
// OPEN PIPELINE REVENUE
// ========================================

// Adds Amount (converted) for all open opportunities
function calculateOpenPipeline(opportunities) {
    return opportunities
        .filter(row => isOpen(row["Opportunity Stage"]))
        .reduce((total, row) => {
            return total + parseNumber(row["Amount (converted)"]);
        }, 0);
}
// ========================================
// WEIGHTED REVENUE
// ========================================

// Adds Expected Revenue (converted) for all open opportunities
function calculateWeightedRevenue(opportunities) {
    return opportunities
        .filter(row => isOpen(row["Opportunity Stage"]))
        .reduce((total, row) => {
            return total + parseNumber(row["Expected Revenue (converted)"]);
        }, 0);
}
// ========================================
// WIN PERCENTAGE
// ========================================

// Calculates win rate using only completed opportunities
function calculateWinRate(opportunities) {

    // Count opportunities that were won
    const wins = opportunities.filter(row =>
        isWon(row["Opportunity Stage"])
    ).length;

    // Count opportunities that were lost
    const losses = opportunities.filter(row =>
        isLost(row["Opportunity Stage"])
    ).length;

    // Total completed opportunities
    const totalClosed = wins + losses;

    // Prevent division by zero
    if (totalClosed === 0) {
        return 0;
    }
// ========================================
// LOAD SALESFORCE OPPORTUNITY DATA
// ========================================

// Reads a CSV row while correctly handling commas inside quoted fields
function parseCSVLine(line) {
    const values = [];
    let currentValue = "";
    let insideQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const character = line[i];

        if (character === '"') {
            if (insideQuotes && line[i + 1] === '"') {
                currentValue += '"';
                i++;
            } else {
                insideQuotes = !insideQuotes;
            }
        } else if (character === "," && !insideQuotes) {
            values.push(currentValue);
            currentValue = "";
        } else {
            currentValue += character;
        }
    }

    values.push(currentValue);

    return values;
}


// Converts the CSV text into JavaScript objects
function parseCSV(csvText) {

    const lines = csvText
        .split(/\r?\n/)
        .filter(line => line.trim() !== "");

    const headers = parseCSVLine(lines[0]).map(header => header.trim());

    return lines.slice(1).map(line => {

        const values = parseCSVLine(line);

        const row = {};

        headers.forEach((header, index) => {
            row[header] = values[index] ? values[index].trim() : "";
        });

        return row;
    });
}

// Formats numbers as US currency
function formatCurrency(value) {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0
    }).format(value);
}

// Loads the Salesforce CSV and calculates the KPIs
async function loadOpportunityData() {

    try {

        const response = await fetch("data/opportunities.csv");

        if (!response.ok) {
            throw new Error("Could not load opportunities.csv");
        }

        const csvText = await response.text();

        const opportunities = parseCSV(csvText);

        const enabledRevenue =
            calculateEnabledRevenue(opportunities);

        const openPipeline =
            calculateOpenPipeline(opportunities);

        const weightedRevenue =
            calculateWeightedRevenue(opportunities);

        const winRate =
            calculateWinRate(opportunities);

// Display the KPI results on the dashboard
document.getElementById("enabled-revenue").textContent =
    formatCurrency(enabledRevenue);

document.getElementById("open-pipeline").textContent =
    formatCurrency(openPipeline);

document.getElementById("weighted-revenue").textContent =
    formatCurrency(weightedRevenue);

document.getElementById("win-rate").textContent =
    winRate.toFixed(1) + "%";

        console.log("Opportunities loaded:", opportunities.length);

        console.log("Enabled Revenue:", enabledRevenue);

        console.log("Open Pipeline Revenue:", openPipeline);

        console.log("Weighted Revenue:", weightedRevenue);

        console.log("WIN%:", winRate);

    } catch (error) {

        console.error("Dashboard data error:", error);

    }
}


// Start loading the data
loadOpportunityData();
    // Calculate WIN%
    return (wins / totalClosed) * 100;
}

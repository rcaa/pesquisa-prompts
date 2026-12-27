/// <reference types="cypress" />

// cypress/tests/ui/transaction-feeds.spec.ts
// Acceptance tests for the Transaction Feeds feature

describe("Transaction Feeds", () => {
  const apiUrl = Cypress.env("apiUrl");

  beforeEach(() => {
    // Reset and seed the database before each test
    cy.task("db:seed");
    // Ensure a clean authentication state
    cy.logoutByXstate();
    // Login as the default test user
    cy.loginByXstate("user1", Cypress.env("defaultPassword"));
  });

  // ------------------------------------------------------------------
  // 1. Verify navigation tabs and default route
  // ------------------------------------------------------------------
  it("shows the correct tab content for each feed type", () => {
    cy.visit("/transactions");
    cy.getBySel("nav-transaction-tabs").should("be.visible");

    // Public feed (default)
    cy.getBySel("nav-public-tab").click();
    cy.url().should("include", "/transactions");
    cy.getBySel("transaction-item").should("have.length.greaterThan", 0);

    // Friends feed
    cy.getBySel("nav-contacts-tab").click();
    cy.url().should("include", "/transactions/contacts");
    cy.getBySel("transaction-item").should("have.length.greaterThan", 0);

    // Personal feed
    cy.getBySel("nav-personal-tab").click();
    cy.url().should("include", "/transactions/personal");
    cy.getBySel("transaction-item").should("have.length.greaterThan", 0);
  });

  // ------------------------------------------------------------------
  // 2. Pagination works on each feed
  // ------------------------------------------------------------------
  it("fetches the next page of transactions when requested", () => {
    const pageSize = Cypress.env("paginationPageSize") || 10;

    cy.visit("/transactions");
    cy.getBySel("transaction-item").should("have.length", pageSize);

    // Trigger next page fetch via the machine
    cy.nextTransactionFeedPage("transactionListService", 2);

    // Wait for the API call
    cy.server();
    cy.route("GET", `${apiUrl}/transactions*`).as("fetchPage");
    cy.wait("@fetchPage").its("status").should("eq", 200);

    // Verify that new items are rendered
    cy.getBySel("transaction-item").should("have.length", pageSize * 2);
  });

  // ------------------------------------------------------------------
  // 3. Date range filter updates the list
  // ------------------------------------------------------------------
  it("filters transactions by a selected date range", () => {
    const start = new Date();
    start.setDate(start.getDate() - 7); // 7 days ago
    const end = new Date();

    cy.visit("/transactions/personal");
    cy.getBySel("transaction-item").should("have.length.greaterThan", 0);

    // Open date range filter and pick dates
    cy.pickDateRange(start, end);

    // Wait for the filtered API call
    cy.server();
    cy.route("GET", `${apiUrl}/transactions*`).as("filterByDate");
    cy.wait("@filterByDate").its("status").should("eq", 200);

    // Verify that all displayed items fall within the range
    cy.getBySel("transaction-item").each(($el) => {
      const dateText = $el.find("[data-test=transaction-date]").text();
      const txDate = new Date(dateText);
      expect(txDate).to.be.within(start, end);
    });
  });

  // ------------------------------------------------------------------
  // 4. Amount range filter updates the list
  // ------------------------------------------------------------------
  it("filters transactions by a selected amount range", () => {
    const min = 10;
    const max = 50;

    cy.visit("/transactions/contacts");
    cy.getBySel("transaction-item").should("have.length.greaterThan", 0);

    // Open amount range filter and set values
    cy.setTransactionAmountRange(min, max);

    // Wait for the filtered API call
    cy.server();
    cy.route("GET", `${apiUrl}/transactions*`).as("filterByAmount");
    cy.wait("@filterByAmount").its("status").should("eq", 200);

    // Verify that all displayed items fall within the amount range
    cy.getBySel("transaction-item").each(($el) => {
      const amountText = $el.find("[data-test=transaction-amount]").text();
      const amount = parseFloat(amountText.replace(/[^\d.-]/g, ""));
      expect(amount).to.be.within(min, max);
    });
  });

  // ------------------------------------------------------------------
  // 5. Creating a transaction updates the personal feed
  // ------------------------------------------------------------------
  it("creates a new transaction and appears in the personal feed", () => {
    // Create a transaction via the UI service
    cy.createTransaction({
      transactionType: "SEND",
      amount: 25,
      description: "Test transaction",
      sender: { id: "user1" },
      receiver: { id: "user2" },
    });

    // Verify API call
    cy.server();
    cy.route("POST", `${apiUrl}/transactions`).as("createTx");
    cy.wait("@createTx").its("status").should("eq", 200);

    // Navigate to personal feed
    cy.visit("/transactions/personal");
    cy.getBySel("transaction-item")
      .should("contain", "Test transaction")
      .first()
      .should("be.visible");
  });

  // ------------------------------------------------------------------
  // 6. Drawer behavior on mobile viewport
  // ------------------------------------------------------------------
  context("Mobile view", () => {
    beforeEach(() => {
      cy.viewport(Cypress.env("mobileViewportWidthBreakpoint"), 800);
    });

    it("opens and closes the navigation drawer correctly", () => {
      cy.visit("/transactions");
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-username").should("contain", "user1");
      cy.getBySel("sidenav-toggle").click({ force: true });
      cy.getBySel("sidenav-username").should("not.be.visible");
    });
  });
});

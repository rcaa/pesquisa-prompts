/// <reference types="cypress" />

// cypress/tests/ui/transaction-feeds.spec.ts
// Acceptance tests for the Transaction Feeds feature

describe("Transaction Feeds", () => {
  const apiUrl = Cypress.env("apiUrl");

  beforeEach(() => {
    // Reset and seed the database before each test
    cy.task("db:seed");
    // Seed default users and transactions
    cy.login("alice", Cypress.env("defaultPassword"));
    cy.visit("/transactions");
  });

  afterEach(() => {
    cy.logoutByXstate();
  });

  context("Navigation Tabs", () => {
    it("shows the correct tab content when switching tabs", () => {
      // Everyone tab (public)
      cy.getBySel("nav-public-tab").click();
      cy.getBySel("transaction-list-filter-date-range-button")
        .should("be.visible");
      cy.getBySel("transaction-item")
        .should("have.length.greaterThan", 0);

      // Friends tab (contacts)
      cy.getBySel("nav-contacts-tab").click();
      cy.getBySel("transaction-item")
        .should("have.length.greaterThan", 0);

      // Mine tab (personal)
      cy.getBySel("nav-personal-tab").click();
      cy.getBySel("transaction-item")
        .should("have.length.greaterThan", 0);
    });
  });

  context("Pagination", () => {
    it("loads the next page of transactions when requested", () => {
      // Assume pagination page size is 10
      const pageSize = Cypress.env("paginationPageSize") || 10;

      // Capture initial number of items
      cy.getBySel("transaction-item")
        .its("length")
        .then((initialCount) => {
          // Trigger next page fetch via XState service
          cy.nextTransactionFeedPage("transactionListService", 2);

          // Wait for the service to fetch
          cy.wait("@getTransactions"); // route defined in plugins

          // Verify that new items are appended
          cy.getBySel("transaction-item")
            .its("length")
            .should("equal", initialCount + pageSize);
        });
    });
  });

  context("Date Range Filter", () => {
    it("filters transactions by a selected date range", () => {
      const start = new Date();
      start.setDate(start.getDate() - 7);
      const end = new Date();

      // Open date range filter and pick dates
      cy.pickDateRange(start, end);

      // Verify that the filter button shows the selected range
      cy.getBySel("transaction-list-filter-date-range-button")
        .should("contain.text", `${start.toLocaleDateString()} - ${end.toLocaleDateString()}`);

      // Verify that the list only contains transactions within the range
      cy.getBySel("transaction-item")
        .each(($el) => {
          const dateText = $el.find("[data-test=transaction-date]").text();
          const txDate = new Date(dateText);
          expect(txDate).to.be.within(start, end);
        });
    });

    it("clears the date range filter", () => {
      const start = new Date();
      start.setDate(start.getDate() - 7);
      const end = new Date();

      cy.pickDateRange(start, end);

      // Click clear button on the chip
      cy.getBySel("transaction-list-filter-date-clear-button").click();

      // Verify that the filter button resets to ALL
      cy.getBySel("transaction-list-filter-date-range-button")
        .should("contain.text", "Date: ALL");
    });
  });

  context("Amount Range Filter", () => {
    it("filters transactions by a selected amount range", () => {
      // Open amount range filter
      cy.getBySel("transaction-list-filter-amount-range-button").click();

      // Set amount range to 10 - 50
      cy.getBySel("transaction-list-filter-amount-range-slider")
        .invoke("val")
        .then((val) => {
          // Slider value is an array of two numbers
          const [min, max] = [10, 50];
          cy.getBySel("transaction-list-filter-amount-range-slider")
            .trigger("input", { clientX: min * 3 })
            .trigger("input", { clientX: max * 3 })
            .trigger("change");
        });

      // Verify that the chip label updates
      cy.getBySel("transaction-list-filter-amount-range-button")
        .should("contain.text", "Amount: 10 - 50");

      // Verify that all displayed transactions are within the range
      cy.getBySel("transaction-item")
        .each(($el) => {
          const amountText = $el.find("[data-test=transaction-amount]").text();
          const amount = parseFloat(amountText.replace(/[^0-9.-]+/g, ""));
          expect(amount).to.be.within(10, 50);
        });
    });

    it("clears the amount range filter", () => {
      cy.getBySel("transaction-list-filter-amount-range-button").click();
      cy.getBySel("transaction-list-filter-amount-clear-button").click();

      cy.getBySel("transaction-list-filter-amount-range-button")
        .should("contain.text", "Amount: 0 - 100");
    });
  });

  context("Transaction Creation", () => {
    it("creates a new transaction and appears in personal feed", () => {
      // Create a transaction via XState service
      const payload = {
        transactionType: "SEND",
        amount: 25,
        description: "Lunch payment",
        sender: { id: "alice" },
        receiver: { id: "bob" },
      };
      cy.createTransaction(payload);

      // Verify that the transaction appears in the personal feed
      cy.getBySel("nav-personal-tab").click();
      cy.getBySel("transaction-item")
        .should("contain.text", "Lunch payment")
        .and("contain.text", "$25.00");
    });
  });

  context("Drawer Behavior on Mobile", () => {
    beforeEach(() => {
      cy.viewport(Cypress.env("mobileViewportWidthBreakpoint") - 10, 800);
    });

    it("opens and closes the side navigation drawer", () => {
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-username").should("be.visible");
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-username").should("not.be.visible");
    });
  });
});

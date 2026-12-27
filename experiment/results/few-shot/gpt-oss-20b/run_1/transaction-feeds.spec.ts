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
    it("loads the next page of transactions when clicking next", () => {
      // Assume pagination page size is 10
      cy.getBySel("transaction-item")
        .should("have.length", 10);

      // Click next page button
      cy.getBySel("pagination-next-btn").click();

      // Wait for the fetch request
      cy.wait("@getTransactions").its("status").should("eq", 200);

      // Verify new items are displayed
      cy.getBySel("transaction-item")
        .should("have.length", 10)
        .first()
        .should("contain", "Transaction");
    });
  });

  context("Date Range Filter", () => {
    it("filters transactions by a selected date range", () => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 7);
      const endDate = new Date();

      // Open date range filter
      cy.getBySel("transaction-list-filter-date-range-button").click();

      // Pick dates using the calendar component
      cy.pickDateRange(startDate, endDate);

      // Verify that the filter button shows the selected range
      cy.getBySel("transaction-list-filter-date-range-button")
        .should("contain", startDate.toLocaleDateString());

      // Verify that the API request contains the correct query params
      cy.wait("@getTransactions").then((xhr) => {
        const query = new URLSearchParams(xhr.request.url.split("?")[1]);
        expect(query.get("dateRangeStart")).to.eq(
          startDate.toISOString().split("T")[0]
        );
        expect(query.get("dateRangeEnd")).to.eq(
          endDate.toISOString().split("T")[0]
        );
      });

      // Verify that the list contains only transactions within the range
      cy.getBySel("transaction-item")
        .each(($el) => {
          const dateText = $el.find("[data-test=transaction-date]").text();
          const txDate = new Date(dateText);
          expect(txDate).to.be.within(startDate, endDate);
        });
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
          // The slider value is an array of two numbers
          const [min, max] = [10, 50];
          cy.getBySel("transaction-list-filter-amount-range-slider")
            .trigger("input", { clientX: min * 3 })
            .trigger("input", { clientX: max * 3 })
            .trigger("change");
        });

      // Verify that the filter button shows the selected range
      cy.getBySel("transaction-list-filter-amount-range-button")
        .should("contain", "$10.00 - $50.00");

      // Verify that the API request contains the correct query params
      cy.wait("@getTransactions").then((xhr) => {
        const query = new URLSearchParams(xhr.request.url.split("?")[1]);
        expect(query.get("amountMin")).to.eq("10");
        expect(query.get("amountMax")).to.eq("50");
      });

      // Verify that the list contains only transactions within the amount range
      cy.getBySel("transaction-item")
        .each(($el) => {
          const amountText = $el.find("[data-test=transaction-amount]").text();
          const amount = parseFloat(amountText.replace(/[^0-9.-]+/g, ""));
          expect(amount).to.be.within(10, 50);
        });
    });
  });

  context("Transaction Creation Flow", () => {
    it("creates a new transaction and appears in the personal feed", () => {
      // Create a transaction via the UI
      cy.getBySel("new-transaction-btn").click();
      cy.getBySel("transaction-type-select").select("Send");
      cy.getBySel("transaction-receiver-input").type("bob");
      cy.getBySel("transaction-amount-input").type("25");
      cy.getBySel("transaction-description-input").type("Lunch");
      cy.getBySel("transaction-submit-btn").click();

      // Wait for the create request
      cy.wait("@createTransaction").its("status").should("eq", 200);

      // Verify that the new transaction appears at the top of the personal feed
      cy.getBySel("nav-personal-tab").click();
      cy.getBySel("transaction-item")
        .first()
        .should("contain", "Lunch")
        .and("contain", "$25.00");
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

/// <reference types="cypress" />

describe("Transaction Feeds", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("GET", "/transactions*").as("getTransactions");
    cy.route("GET", "/transactions/public*").as("getPublicTransactions");
    cy.route("GET", "/transactions/contacts*").as("getContactsTransactions");

    // Login as default user (e.g., Heath Abbot)
    cy.loginByXstate("heath93", "s3cret");
  });

  it("displays public, contacts, and personal transaction feeds and navigates between tabs", () => {
    // 1. Verify Public (Everyone) feed by default
    cy.wait("@getPublicTransactions");
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // 2. Navigate to Contacts (Friends) feed
    cy.getBySel("nav-contacts-tab").click();
    cy.wait("@getContactsTransactions");
    cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
    cy.url().should("include", "/contacts");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // 3. Navigate to Personal (Mine) feed
    cy.getBySel("nav-personal-tab").click();
    cy.wait("@getTransactions");
    cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
    cy.url().should("include", "/personal");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Return to Public feed
    cy.getBySel("nav-public-tab").click();
    cy.wait("@getPublicTransactions");
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
    cy.url().should("not.include", "/contacts");
    cy.url().should("not.include", "/personal");
  });

  it("filters transactions by amount range", () => {
    cy.wait("@getPublicTransactions");

    // Use custom command to set amount range between $10 and $50
    cy.setTransactionAmountRange(10, 50);

    cy.wait("@getPublicTransactions").then((xhr: any) => {
      expect(xhr.url).to.include("amountMin=10");
      expect(xhr.url).to.include("amountMax=50");
    });

    cy.getBySel("transaction-list-filter-amount-range-button").should(
      "contain",
      "Amount: $10.00 - $50.00"
    );

    // Clear filter
    cy.getBySel("transaction-list-filter-amount-range-button").click({ force: true });
    cy.getBySel("transaction-list-filter-amount-clear-button").click();
    cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount: $0.00 - $100.00");
  });

  it("filters transactions by date range", () => {
    cy.wait("@getPublicTransactions");

    const startDate = new Date(2020, 3, 1);
    const endDate = new Date(2020, 3, 30);

    cy.pickDateRange(startDate, endDate);

    cy.wait("@getPublicTransactions").then((xhr: any) => {
      expect(xhr.url).to.include("dateRangeStart");
      expect(xhr.url).to.include("dateRangeEnd");
    });

    cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible").click();
    cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
  });

  it("paginates through transaction feed items", () => {
    cy.wait("@getPublicTransactions");

    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Use nextTransactionFeedPage custom command or scroll/pagination buttons if available,
    // demonstrating interaction with the underlying xstate service or infinite scroll.
    cy.nextTransactionFeedPage("publicTransactionsService", 2);
    cy.wait("@getPublicTransactions");

    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
  });
});

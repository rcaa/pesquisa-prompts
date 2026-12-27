/// <reference types="cypress" />

describe("Transaction Feeds", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions/public*").as("getPublicTransactions");
    cy.route("GET", "/transactions/contacts*").as("getContactsTransactions");
    cy.route("GET", "/transactions*").as("getPersonalTransactions");

    cy.loginByXstate("Katharina_Bernier");
  });

  describe("Feed Navigation", () => {
    it("navigates between Public, Contacts, and Personal feeds", () => {
      // Starts on Public feed
      cy.location("pathname").should("equal", "/");
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

      // Switch to Contacts (Friends) feed
      cy.getBySel("nav-contacts-tab").click();
      cy.wait("@getContactsTransactions").its("status").should("equal", 200);
      cy.location("pathname").should("equal", "/contacts");
      cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

      // Switch to Personal (Mine) feed
      cy.getBySel("nav-personal-tab").click();
      cy.wait("@getPersonalTransactions").its("status").should("equal", 200);
      cy.location("pathname").should("equal", "/personal");
      cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

      // Switch back to Public (Everyone) feed
      cy.getBySel("nav-public-tab").click();
      cy.wait("@getPublicTransactions").its("status").should("equal", 200);
      cy.location("pathname").should("equal", "/");
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
    });
  });

  describe("Transaction Feed Filtering", () => {
    it("filters transactions by date range and clears the filter", () => {
      cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");

      const startDate = new Date(2019, 0, 1);
      const endDate = new Date(2025, 11, 31);

      cy.pickDateRange(startDate, endDate);
      cy.wait("@getPublicTransactions").its("status").should("equal", 200);

      cy.getBySel("transaction-list-filter-date-range-button").should(
        "not.contain",
        "Date: ALL"
      );

      // Clear the date filter
      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.wait("@getPublicTransactions").its("status").should("equal", 200);

      cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
    });

    it("filters transactions by amount range and clears the filter", () => {
      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "Amount: $0 - $1,000"
      );

      // Filter transactions between $50 and $550 ($500 to $5500 in slider units)
      cy.setTransactionAmountRange(500, 5500);
      cy.wait("@getPublicTransactions").its("status").should("equal", 200);

      cy.getBySel("transaction-list-filter-amount-range-button").click();
      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.wait("@getPublicTransactions").its("status").should("equal", 200);

      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "Amount: $0 - $1,000"
      );
    });
  });

  describe("Transaction Feed Pagination", () => {
    it("fetches the next page of transactions in public feed", () => {
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

      cy.nextTransactionFeedPage("publicTransactionService", 2);
      cy.wait("@getPublicTransactions").its("status").should("equal", 200);

      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    });

    it("fetches the next page of transactions in personal feed", () => {
      cy.getBySel("nav-personal-tab").click();
      cy.wait("@getPersonalTransactions").its("status").should("equal", 200);

      cy.nextTransactionFeedPage("personalTransactionService", 2);
      cy.wait("@getPersonalTransactions").its("status").should("equal", 200);

      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    });
  });
});

/// <reference types="cypress" />

describe("Transaction Feeds", () => {
  const ctx: any = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions/public*").as("publicTransactions");
    cy.route("GET", "/transactions/contacts*").as("contactsTransactions");
    cy.route("GET", "/transactions?*").as("personalTransactions");

    cy.database("find", "users").then((user: any) => {
      ctx.user = user;
      return cy.loginByXstate(ctx.user.username);
    });
  });

  describe("Feed Navigation and Display", () => {
    it("renders the public feed by default and displays transaction details", () => {
      cy.location("pathname").should("equal", "/");
      cy.getBySel("nav-public-tab").should("be.visible");
      cy.getBySel("list-skeleton").should("not.be.visible");

      cy.getBySelLike("transaction-item")
        .should("have.length.greaterThan", 0)
        .first()
        .within(() => {
          cy.getBySel("transaction-like-count").should("be.visible");
          cy.getBySel("transaction-comment-count").should("be.visible");
        });
    });

    it("navigates to contacts (friends) transaction feed", () => {
      cy.getBySel("nav-contacts-tab").click();
      cy.wait("@contactsTransactions");

      cy.location("pathname").should("equal", "/contacts");
      cy.getBySel("list-skeleton").should("not.be.visible");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("navigates to personal (mine) transaction feed", () => {
      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");

      cy.location("pathname").should("equal", "/personal");
      cy.getBySel("list-skeleton").should("not.be.visible");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });
  });

  describe("Transaction Filtering", () => {
    it("filters transactions by date range and clears the filter", () => {
      const startDate = new Date(2020, 0, 1);
      const endDate = new Date(2020, 0, 15);

      cy.getBySel("transaction-list-filter-date-range-button").should(
        "contain",
        "Date: ALL"
      );

      cy.pickDateRange(startDate, endDate);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");

      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-date-range-button").should(
        "contain",
        "Date: ALL"
      );
    });

    it("filters transactions by amount range and clears the filter", () => {
      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "Amount: $0 - $1,000"
      );

      cy.setTransactionAmountRange(200, 800);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "$200 - $800"
      );

      cy.getBySel("transaction-list-filter-amount-range-button")
        .scrollIntoView()
        .click({ force: true });
      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "Amount: $0 - $1,000"
      );
    });

    it("filters transactions by both date range and amount range", () => {
      const startDate = new Date(2020, 0, 1);
      const endDate = new Date(2020, 0, 15);

      cy.pickDateRange(startDate, endDate);
      cy.wait("@publicTransactions");
      cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");

      cy.setTransactionAmountRange(100, 500);
      cy.wait("@publicTransactions");
      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "$100 - $500"
      );

      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.wait("@publicTransactions");
      cy.getBySel("transaction-list-filter-date-range-button").should(
        "contain",
        "Date: ALL"
      );

      cy.getBySel("transaction-list-filter-amount-range-button")
        .scrollIntoView()
        .click({ force: true });
      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.wait("@publicTransactions");
      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "Amount: $0 - $1,000"
      );
    });
  });

  describe("Feed Pagination", () => {
    it("fetches the next page of transactions in the public feed", () => {
      cy.getBySel("list-skeleton").should("not.be.visible");
      cy.getBySelLike("transaction-item")
        .its("length")
        .then((initialCount) => {
          cy.nextTransactionFeedPage("publicTransactionService", 2);
          cy.wait("@publicTransactions");

          cy.getBySelLike("transaction-item")
            .its("length")
            .should("be.greaterThan", initialCount);
        });
    });

    it("fetches the next page of transactions in the personal feed", () => {
      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");
      cy.getBySel("list-skeleton").should("not.be.visible");

      cy.getBySelLike("transaction-item")
        .its("length")
        .then((initialCount) => {
          cy.nextTransactionFeedPage("personalTransactionService", 2);
          cy.wait("@personalTransactions");

          cy.getBySelLike("transaction-item")
            .its("length")
            .should("be.greaterThan", initialCount);
        });
    });
  });

  describe("Mobile Filter Drawers", () => {
    beforeEach(() => {
      cy.viewport("iphone-6");
    });

    it("opens and closes the date range filter drawer on mobile", () => {
      cy.getBySel("transaction-list-filter-date-range-button").click({ force: true });
      cy.getBySel("date-range-filter-drawer").should("be.visible");

      cy.getBySel("date-range-filter-drawer-close").click();
      cy.getBySel("date-range-filter-drawer").should("not.be.visible");
    });

    it("opens and closes the amount range filter drawer on mobile", () => {
      cy.getBySel("transaction-list-filter-amount-range-button").click({ force: true });
      cy.getBySel("amount-range-filter-drawer").should("be.visible");

      cy.getBySel("amount-range-filter-drawer-close").click();
      cy.getBySel("amount-range-filter-drawer").should("not.be.visible");
    });
  });
});

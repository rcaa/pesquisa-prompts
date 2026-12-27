/// <reference types="cypress" />

describe("Transaction Feeds", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.login("Toby.Robel", "s3cret");
  });

  it("renders public, contacts, and personal transaction feeds and navigates between tabs", () => {
    cy.url().should("include", "/");
    cy.getBySel("nav-public-tab").should("have.attr", "aria-selected", "true");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    cy.getBySel("nav-contacts-tab").click();
    cy.url().should("include", "/contacts");
    cy.getBySel("nav-contacts-tab").should("have.attr", "aria-selected", "true");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    cy.getBySel("nav-personal-tab").click();
    cy.url().should("include", "/personal");
    cy.getBySel("nav-personal-tab").should("have.attr", "aria-selected", "true");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
  });

  it("filters transactions by amount range", () => {
    cy.server();
    cy.route("GET", "/transactions*").as("getTransactions");

    cy.visit("/");
    cy.wait("@getTransactions");

    cy.getBySel("transaction-list-filter-amount-range-button").click();
    cy.getBySel("transaction-list-filter-amount-range").should("be.visible");

    cy.setTransactionAmountRange(10, 50);

    cy.wait("@getTransactions").then((xhr: any) => {
      expect(xhr.url).to.include("amountMin=10");
      expect(xhr.url).to.include("amountMax=50");
    });

    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
  });

  it("filters transactions by date range", () => {
    cy.server();
    cy.route("GET", "/transactions*").as("getTransactions");

    cy.visit("/");
    cy.wait("@getTransactions");

    const startDate = new Date(2020, 3, 1);
    const endDate = new Date(2020, 3, 30);

    cy.pickDateRange(startDate, endDate);

    cy.wait("@getTransactions").then((xhr: any) => {
      expect(xhr.url).to.include("dateRangeStart");
      expect(xhr.url).to.include("dateRangeEnd");
    });

    cy.getBySel("transaction-list-filter-date-clear-button").click();
    cy.wait("@getTransactions");
  });

  it("supports infinite scrolling or pagination on the public transaction feed", () => {
    cy.server();
    cy.route("GET", "/transactions/public*").as("getPublicTransactions");

    cy.visit("/");
    cy.wait("@getPublicTransactions");

    cy.getBySelLike("transaction-item").as("initialItems");
    cy.get("@initialItems").then(($initialList) => {
      const initialCount = $initialList.length;

      cy.nextTransactionFeedPage("publicTransactionsService", 2);

      cy.wait("@getPublicTransactions");
      cy.getBySelLike("transaction-item").should(
        "have.length.greaterThan",
        initialCount
      );
    });
  });

  it("displays transaction detail view when a transaction item is clicked", () => {
    cy.server();
    cy.route("GET", "/transactions/*").as("getTransactionDetail");

    cy.visit("/");
    cy.getBySelLike("transaction-item").first().click();

    cy.wait("@getTransactionDetail");
    cy.getBySel("transaction-detail-header").should("be.visible");
    cy.getBySel("transaction-likes-count").should("be.visible");
    cy.getBySel("comment-list").should("be.visible");
  });
});

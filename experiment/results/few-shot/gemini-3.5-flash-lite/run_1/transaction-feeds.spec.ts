/// <reference types="cypress" />

describe("Transaction Feeds", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.login("tara_wrigley", "s3cret");
  });

  it("displays public, contacts, and personal transaction feeds and navigates between tabs", () => {
    cy.url().should("include", "/");
    cy.getBySel("nav-public-tab").should("be.visible");
    cy.getBySel("nav-contacts-tab").should("be.visible");
    cy.getBySel("nav-personal-tab").should("be.visible");

    cy.getBySel("transaction-list").should("be.visible");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    cy.getBySel("nav-contacts-tab").click();
    cy.url().should("include", "/contacts");
    cy.getBySel("transaction-list").should("be.visible");

    cy.getBySel("nav-personal-tab").click();
    cy.url().should("include", "/personal");
    cy.getBySel("transaction-list").should("be.visible");

    cy.getBySel("nav-public-tab").click();
    cy.url().should("not.include", "/contacts");
    cy.url().should("not.include", "/personal");
  });

  it("filters transactions by amount range using the custom command and filter components", () => {
    cy.server();
    cy.route("GET", "/transactions*").as("getFilteredTransactions");

    cy.visit("/");
    cy.getBySel("transaction-list").should("be.visible");

    cy.setTransactionAmountRange(10, 50);

    cy.getBySel("transaction-list-filter-amount-range-text").should(
      "contain",
      "Amount Range: $10 - $50"
    );

    cy.wait("@getFilteredTransactions");
    cy.getBySel("transaction-list").should("be.visible");
  });

  it("filters transactions by date range using pickDateRange custom command", () => {
    cy.server();
    cy.route("GET", "/transactions*").as("getDateFilteredTransactions");

    cy.visit("/");
    cy.getBySel("transaction-list").should("be.visible");

    const startDate = new Date(2020, 3, 1);
    const endDate = new Date(2020, 3, 30);

    cy.pickDateRange(startDate, endDate);

    cy.wait("@getDateFilteredTransactions");
    cy.getBySel("transaction-list").should("be.visible");
  });

  it("views transaction details when clicking on a transaction item", () => {
    cy.visit("/");
    cy.getBySel("transaction-list").should("be.visible");

    cy.getBySelLike("transaction-item")
      .first()
      .invoke("attr", "data-test")
      .then((dataTestAttr) => {
        const transactionId = dataTestAttr?.replace("transaction-item-", "");
        cy.getBySel(dataTestAttr!).click();
        cy.url().should("include", `/transaction/${transactionId}`);
        cy.getBySelLike("transaction-detail").should("be.visible");
      });
  });
});

/// <reference types="cypress" />

describe("New Transaction", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/users*").as("getUsers");

    // Login using custom command or Xstate login
    cy.loginByXstate("heath93");
    cy.visit("/transaction/new");
  });

  it("navigates to new transaction page and displays search input and user list", () => {
    cy.getBySel("user-list-search-input").should("be.visible");
    cy.getBySelLike("user-list-item").should("have.length.greaterThan", 0);
  });

  it("searches for a user and selects them to proceed to payment step", () => {
    cy.getBySel("user-list-search-input").type("Ted");
    cy.wait("@getUsers");
    cy.getBySelLike("user-list-item").first().click();

    // Verify step two: payment form is visible
    cy.getBySel("transaction-create-amount-input").should("be.visible");
    cy.getBySel("transaction-create-description-input").should("be.visible");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");
  });

  it("submits a payment transaction to a selected contact and shows confirmation", () => {
    // Select first user
    cy.getBySelLike("user-list-item").first().click();

    // Fill out payment form
    cy.getBySel("transaction-create-amount-input").type("35.00");
    cy.getBySel("transaction-create-description-input").type("Dinner on Saturday");

    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled").click();

    cy.wait("@createTransaction").its("status").should("equal", 200);

    // Verify step three: confirmation view
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");

    // Return to transactions feed
    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.url().should("eq", `${Cypress.config().baseUrl}/`);
  });

  it("submits a request transaction to a selected contact and shows confirmation", () => {
    // Select first user
    cy.getBySelLike("user-list-item").first().click();

    // Fill out request form
    cy.getBySel("transaction-create-amount-input").type("150");
    cy.getBySel("transaction-create-description-input").type("Concert tickets");

    cy.getBySel("transaction-create-submit-request").should("not.be.disabled").click();

    cy.wait("@createTransaction").its("status").should("equal", 200);

    // Verify step three: confirmation view
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");

    // Create another transaction
    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.url().should("include", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");
  });
});

/// <reference types="cypress" />

describe("New Transaction", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/users*").as("getUsers");

    cy.loginByXstate("Katharina_Bernier");
  });

  it("searches and selects a contact to initiate a transaction", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type("Devon");
    cy.wait("@getUsers");

    cy.getBySelLike("user-list-item")
      .should("have.length.at.least", 1)
      .first()
      .contains("Devon");

    cy.getBySelLike("user-list-item").first().click();

    cy.getBySel("transaction-create-form").should("be.visible");
    cy.getBySel("transaction-create-amount-input").should("be.visible");
    cy.getBySel("transaction-create-description-input").should("be.visible");
  });

  it("submits a payment transaction and returns to transactions feed", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type("Devon");
    cy.getBySelLike("user-list-item").first().click();

    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Dinner expense");

    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.contains("Paid $50.00 for Dinner expense").should("be.visible");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("equal", "/");
  });

  it("submits a request transaction and clicks to create another transaction", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type("Devon");
    cy.getBySelLike("user-list-item").first().click();

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Movie ticket");

    cy.getBySel("transaction-create-submit-request").click();
    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.contains("Requested $35.00 for Movie ticket").should("be.visible");

    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("displays form validation feedback and disables submission for invalid inputs", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type("Devon");
    cy.getBySelLike("user-list-item").first().click();

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").focus().blur();
    cy.contains("Please enter a valid amount").should("be.visible");

    cy.getBySel("transaction-create-description-input").focus().blur();
    cy.contains("Please enter a note").should("be.visible");

    cy.getBySel("transaction-create-amount-input").type("20");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-description-input").type("Coffee");
    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
    cy.getBySel("transaction-create-submit-request").should("not.be.disabled");
  });
});

/// <reference types="cypress" />

describe("New Transaction", () => {
  const ctx: any = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/users*").as("allUsers");
    cy.route("GET", "/users/search*").as("usersSearch");
    cy.route("GET", "/checkAuth").as("getUserProfile");

    cy.database("filter", "users").then((users: any) => {
      ctx.user = users[0];
      ctx.contact = users[1];

      return cy.loginByXstate(ctx.user.username);
    });
  });

  it("navigates to the new transaction form, selects a user and submits a transaction payment", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.location("pathname").should("include", "/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.contact.firstName, { force: true });
    cy.wait("@usersSearch");
    cy.getBySelLike("user-list-item").first().click();

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Lunch payment");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.getBySel("alert-bar-success")
      .should("be.visible")
      .and("contain", "Transaction Submitted!");
    cy.contains("Paid $35.00 for Lunch payment").should("be.visible");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("equal", "/");
    cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
  });

  it("navigates to the new transaction form, selects a user and submits a transaction request", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.location("pathname").should("include", "/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.contact.firstName, { force: true });
    cy.wait("@usersSearch");
    cy.getBySelLike("user-list-item").first().click();

    cy.getBySel("transaction-create-amount-input").type("25");
    cy.getBySel("transaction-create-description-input").type("Dinner refund");
    cy.getBySel("transaction-create-submit-request").click();

    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.getBySel("alert-bar-success")
      .should("be.visible")
      .and("contain", "Transaction Submitted!");
    cy.contains("Requested $25.00 for Dinner refund").should("be.visible");
  });

  it("submits a transaction payment and then submits another transaction", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySelLike("user-list-item").first().click();

    cy.getBySel("transaction-create-amount-input").type("15");
    cy.getBySel("transaction-create-description-input").type("Coffee");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction").its("status").should("equal", 200);
    cy.getBySel("alert-bar-success")
      .should("be.visible")
      .and("contain", "Transaction Submitted!");

    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.getBySel("user-list-search-input").should("be.visible");
    cy.getBySelLike("user-list-item").should("have.length.at.least", 1);
  });

  it("searches for contacts by username and email attributes", () => {
    cy.getBySel("nav-top-new-transaction").click();

    cy.getBySel("user-list-search-input").type(ctx.contact.username, { force: true });
    cy.wait("@usersSearch");
    cy.getBySelLike("user-list-item")
      .should("have.length", 1)
      .first()
      .should("contain", ctx.contact.username);

    cy.getBySel("user-list-search-input").clear();
    cy.getBySel("user-list-search-input").type(ctx.contact.email, { force: true });
    cy.wait("@usersSearch");
    cy.getBySelLike("user-list-item")
      .should("have.length", 1)
      .first()
      .should("contain", ctx.contact.email);
  });

  it("displays validation feedback and disables submission when required fields are empty", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySelLike("user-list-item").first().click();

    cy.getBySel("transaction-create-submit-request").should("be.disabled");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Validation check");
    cy.getBySel("transaction-create-amount-input").clear();
    cy.getBySel("transaction-create-description-input").clear();

    cy.get("#transaction-create-amount-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a valid amount");
    cy.get("#transaction-create-description-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a note");

    cy.getBySel("transaction-create-submit-request").should("be.disabled");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("10");
    cy.getBySel("transaction-create-description-input").type("Valid note");

    cy.getBySel("transaction-create-submit-request").should("not.be.disabled");
    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
  });
});

/// <reference types="cypress" />

import { User } from "../../../src/models";

describe("New Transaction", function () {
  const ctx: {
    user?: User;
    contact?: User;
  } = {};

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/users/search*").as("usersSearch");

    cy.database("filter", "users").then((users: User[]) => {
      ctx.user = users[0];
      ctx.contact = users[1];

      return cy.loginByXstate(ctx.user.username);
    });
  });

  it("navigates to the new transaction form, selects a user and submits a transaction payment", function () {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySelLike("user-list-item").contains(ctx.contact!.firstName).click({ force: true });

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Fancy Dinner");
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("equal", "/");
  });

  it("navigates to the new transaction form, selects a user and submits a transaction request", function () {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySelLike("user-list-item").contains(ctx.contact!.firstName).click({ force: true });

    cy.getBySel("transaction-create-amount-input").type("95");
    cy.getBySel("transaction-create-description-input").type("Fancy Dinner");
    cy.getBySel("transaction-create-submit-request").click();
    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("equal", "/");
  });

  it("displays errors on amount and description fields and disables submission", function () {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySelLike("user-list-item").contains(ctx.contact!.firstName).click({ force: true });

    cy.getBySel("transaction-create-amount-input").type("50").find("input").clear().blur();
    cy.get("#transaction-create-amount-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a valid amount");

    cy.getBySel("transaction-create-description-input")
      .type("Heat Check")
      .find("input")
      .clear()
      .blur();
    cy.get("#transaction-create-description-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a note");

    cy.getBySel("transaction-create-submit-request").should("be.disabled");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
  });

  it("submits a transaction payment and creates another transaction", function () {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySelLike("user-list-item").contains(ctx.contact!.firstName).click({ force: true });

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Fancy Dinner");
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("searches for a user by attribute", function () {
    cy.getBySel("nav-top-new-transaction").click();

    cy.getBySel("user-list-search-input").type(ctx.contact!.firstName, { delay: 100 });
    cy.wait("@usersSearch");

    cy.getBySelLike("user-list-item")
      .first()
      .contains(ctx.contact!.firstName);
  });
});

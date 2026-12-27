import Dinero from "dinero.js";
import { User } from "../../../src/models";
import { isMobile } from "../../support/utils";

export interface NewTransactionTestContext {
  user?: User;
  contact?: User;
}

describe("New Transaction", function () {
  const ctx: NewTransactionTestContext = {};

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/transactions/public*").as("publicTransactions");
    cy.route("GET", "/transactions*").as("personalTransactions");
    cy.route("PATCH", "/transactions/*").as("updateTransaction");
    cy.route("GET", "/checkAuth").as("getUserProfile");

    cy.database("filter", "users").then((users: any) => {
      ctx.user = users[0];
      ctx.contact = users[1];

      return cy.loginByApi(ctx.user!.username);
    });

    cy.visit("/");
  });

  it("navigates to the new transaction screen, selects a user and submits a transaction payment", function () {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySelLike("user-list-item").contains(ctx.contact!.firstName).click({ force: true });

    const payment = {
      amount: "35",
      description: "Sushi dinner 🍣",
    };

    cy.getBySel("transaction-create-amount-input").type(payment.amount);
    cy.getBySel("transaction-create-description-input").type(payment.description);
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.getBySel("nav-personal-tab").should("be.visible");
  });

  it("navigates to the new transaction screen, selects a user and submits a transaction request", function () {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySelLike("user-list-item").contains(ctx.contact!.firstName).click({ force: true });

    const request = {
      amount: "95",
      description: "Fancy Hotel 🏨",
    };

    cy.getBySel("transaction-create-amount-input").type(request.amount);
    cy.getBySel("transaction-create-description-input").type(request.description);
    cy.getBySel("transaction-create-submit-request").click();
    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.getBySel("nav-personal-tab").should("be.visible");
  });

  it("displays new transaction errors", function () {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySelLike("user-list-item").contains(ctx.contact!.firstName).click({ force: true });

    cy.getBySel("transaction-create-amount-input").focus().blur();
    cy.get("#transaction-create-amount-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a valid amount");

    cy.getBySel("transaction-create-description-input").focus().blur();
    cy.get("#transaction-create-description-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a note");

    cy.getBySel("transaction-create-submit-request").should("be.disabled");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
  });

  it("submits a transaction payment and verifies the deposit for the receiver", function () {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySelLike("user-list-item").contains(ctx.contact!.firstName).click({ force: true });

    const payment = {
      amount: "25",
      description: "Dinner 🍔",
    };

    cy.getBySel("transaction-create-amount-input").type(payment.amount);
    cy.getBySel("transaction-create-description-input").type(payment.description);
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-return-to-transactions").click();

    cy.loginByApi(ctx.contact!.username);
    cy.visit("/");

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }

    const formattedBalance = Dinero({
      amount: ctx.contact!.balance + parseInt(payment.amount, 10) * 100,
    }).toFormat("$0,0.00");

    cy.getBySel("sidenav-user-balance").should("contain", formattedBalance);
  });

  it("submits a transaction request and accepts the request for the receiver", function () {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySelLike("user-list-item").contains(ctx.contact!.firstName).click({ force: true });

    const request = {
      amount: "95",
      description: "Fancy Hotel 🏨",
    };

    cy.getBySel("transaction-create-amount-input").type(request.amount);
    cy.getBySel("transaction-create-description-input").type(request.description);
    cy.getBySel("transaction-create-submit-request").click();
    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-return-to-transactions").click();

    cy.loginByApi(ctx.contact!.username);
    cy.visit("/");

    cy.getBySel("nav-personal-tab").click();
    cy.wait("@personalTransactions");

    cy.getBySelLike("transaction-item")
      .first()
      .contains(request.description)
      .click({ force: true });

    cy.getBySel("transaction-accept-request").click();
    cy.wait("@updateTransaction");
    cy.getBySel("transaction-detail-header").should("be.visible");
    cy.getBySel("transaction-accept-request").should("not.exist");
  });

  it("searches for a user by attribute", function () {
    cy.getBySel("nav-top-new-transaction").click();

    cy.getBySel("user-list-search-input").type(ctx.contact!.firstName, { force: true });
    cy.getBySelLike("user-list-item").first().contains(ctx.contact!.firstName);

    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.username, { force: true });
    cy.getBySelLike("user-list-item").first().contains(ctx.contact!.username);

    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.email, { force: true });
    cy.getBySelLike("user-list-item").first().contains(ctx.contact

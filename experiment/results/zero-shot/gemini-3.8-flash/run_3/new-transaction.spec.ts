import { User } from "../../../src/models";
import { isMobile } from "../../support/utils";

describe("New Transaction", () => {
  const ctx: {
    user?: User;
    contact?: User;
  } = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/users/search*").as("searchUsers");
    cy.route("GET", "/checkAuth").as("getUserProfile");

    cy.database("filter", "users").then((users: any) => {
      ctx.user = users[0];
      ctx.contact = users[1];

      cy.loginByXstate(ctx.user!.username);
    });
  });

  it("navigates to the new transaction screen, selects a user and submits a transaction payment", () => {
    if (!isMobile()) {
      cy.getBySel("nav-top-new-transaction").click();
    } else {
      cy.visit("/transaction/new");
    }

    cy.location("pathname").should("include", "/transaction/new");

    cy.getBySel("user-list-search-input").should("be.visible");
    cy.getBySel("user-list-search-input").type(ctx.contact!.firstName, { delay: 100 });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible").click();

    cy.getBySel("transaction-create-form").should("be.visible");
    cy.contains(`${ctx.contact!.firstName} ${ctx.contact!.lastName}`).should("be.visible");

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Lunch payment");

    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction").its("response.statusCode").should("eq", 200);

    cy.getBySel("alert-bar").should("be.visible").and("contain", "Transaction Submitted!");
    cy.contains("Paid $35.00 for Lunch payment").should("be.visible");
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");
  });

  it("navigates to the new transaction screen, selects a user and submits a transaction request", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.contact!.username, { delay: 100 });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible").click();

    cy.getBySel("transaction-create-form").should("be.visible");
    cy.contains(`${ctx.contact!.firstName} ${ctx.contact!.lastName}`).should("be.visible");

    cy.getBySel("transaction-create-amount-input").type("120");
    cy.getBySel("transaction-create-description-input").type("Concert tickets");

    cy.getBySel("transaction-create-submit-request").click();
    cy.wait("@createTransaction").its("response.statusCode").should("eq", 200);

    cy.getBySel("alert-bar").should("be.visible").and("contain", "Transaction Submitted!");
    cy.contains("Requested $120.00 for Concert tickets").should("be.visible");
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");
  });

  it("displays error messages on empty inputs and keeps submit buttons disabled until valid", () => {
    cy.visit("/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("10").clear();
    cy.get("#transaction-create-amount-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a valid amount");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    cy.getBySel("transaction-create-description-input").type("Note").clear().blur();
    cy.get("#transaction-create-description-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a note");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Valid description");

    cy.get("#transaction-create-amount-input-helper-text").should("not.exist");
    cy.get("#transaction-create-description-input-helper-text").should("not.exist");
    cy.getBySel("transaction-create-submit-payment").should("be.enabled");
    cy.getBySel("transaction-create-submit-request").should("be.enabled");
  });

  it("searches for a user by name, email, or phone number", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.contact!.firstName, { delay: 100 });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");

    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.email, { delay: 100 });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");

    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.phoneNumber, { delay: 100 });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");
  });

  it("submits a transaction payment and creates another transaction", () => {
    cy.visit("/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("25");
    cy.getBySel("transaction-create-description-input").type("Coffee");
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-create-another-transaction").click();

    cy.location("pathname").should("include", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");
  });

  it("submits a transaction payment and returns to transactions feed", () => {
    cy.visit("/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("15");
    cy.getBySel("transaction-create-description-input").type("Snacks");
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-return-to-transactions").click();

    cy.location("pathname").should("eq", "/");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
  });
});

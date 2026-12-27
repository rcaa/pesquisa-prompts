import { User } from "../../../src/models";

describe("New Transaction", () => {
  const ctx: { user?: User; contact?: User } = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");

    cy.database("filter", "users").then((users: User[]) => {
      ctx.user = users[0];
      ctx.contact = users[1];

      return cy.loginByXstate(ctx.user.username);
    });
  });

  it("navigates to the new transaction form, selects a user and submits a transaction payment", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.location("pathname").should("include", "/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.contact!.firstName);
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible").click();

    cy.contains(`${ctx.contact!.firstName} ${ctx.contact!.lastName}`).should("be.visible");

    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Dinner last night");
    cy.getBySel("transaction-create-submit-payment").should("be.enabled").click();

    cy.wait("@createTransaction");

    cy.contains("Paid $50.00 for Dinner last night").should("be.visible");
    cy.contains("Transaction Submitted!").should("be.visible");
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");
  });

  it("navigates to the new transaction form, selects a user and submits a transaction request", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.location("pathname").should("include", "/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    cy.contains(`${ctx.contact!.firstName} ${ctx.contact!.lastName}`).should("be.visible");

    cy.getBySel("transaction-create-amount-input").type("75");
    cy.getBySel("transaction-create-description-input").type("Electric bill");
    cy.getBySel("transaction-create-submit-request").should("be.enabled").click();

    cy.wait("@createTransaction");

    cy.contains("Requested $75.00 for Electric bill").should("be.visible");
    cy.contains("Transaction Submitted!").should("be.visible");
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");
  });

  it("displays error messages for invalid amount and note fields", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    cy.getBySel("transaction-create-submit-request").should("be.disabled");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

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

    cy.getBySel("transaction-create-amount-input").type("20");
    cy.get("#transaction-create-amount-input-helper-text").should("not.exist");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    cy.getBySel("transaction-create-description-input").type("Coffee");
    cy.get("#transaction-create-description-input-helper-text").should("not.exist");

    cy.getBySel("transaction-create-submit-request").should("be.enabled");
    cy.getBySel("transaction-create-submit-payment").should("be.enabled");
  });

  it("searches for a user by name, email, or phone number", () => {
    cy.getBySel("nav-top-new-transaction").click();

    cy.getBySel("user-list-search-input").type(ctx.contact!.firstName);
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");

    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.email);
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");

    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.phoneNumber);
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");
  });

  it("submits a transaction payment and creates another transaction", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("40");
    cy.getBySel("transaction-create-description-input").type("Movie tickets");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction");

    cy.contains("Paid $40.00 for Movie tickets").should("be.visible");

    cy.getBySel("new-transaction-create-another-transaction").click();

    cy.getBySel("user-list-search-input").should("be.visible");
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");
  });

  it("submits a transaction payment and returns to transactions feed", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("15");
    cy.getBySel("transaction-create-description-input").type("Lunch");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-return-to-transactions").click();

    cy.location("pathname").should("equal", "/");
    cy.getBySel("nav-personal-tab").should("be.visible");
  });
});

import { User } from "../../../src/models";

describe("New Transaction", () => {
  const ctx: { user?: User; contact?: User } = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/users*").as("getUsers");
    cy.route("GET", "/checkAuth").as("getUserProfile");
    cy.route("GET", "/transactions*").as("getTransactions");

    cy.database("filter", "users").then((users: any[]) => {
      ctx.user = users[0];
      ctx.contact = users[1];

      return cy.loginByXstate(ctx.user.username);
    });
  });

  it("navigates to the new transaction form, selects a user and submits a transaction payment", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.location("pathname").should("include", "/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible").click();

    cy.contains(`${ctx.contact!.firstName} ${ctx.contact!.lastName}`).should("be.visible");

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Dinner last night");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction");

    cy.getBySel("alert-bar-success")
      .should("be.visible")
      .and("contain", "Transaction Submitted!");

    cy.contains("Paid $35.00 for Dinner last night").should("be.visible");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("eq", "/");

    cy.getBySel("nav-personal-tab").click();
    cy.getBySelLike("transaction-item").first().should("contain", "Dinner last night");
  });

  it("navigates to the new transaction form, selects a user and submits a transaction request", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.location("pathname").should("include", "/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible").click();

    cy.getBySel("transaction-create-amount-input").type("95");
    cy.getBySel("transaction-create-description-input").type("Electric bill split");
    cy.getBySel("transaction-create-submit-request").click();

    cy.wait("@createTransaction");

    cy.getBySel("alert-bar-success")
      .should("be.visible")
      .and("contain", "Transaction Submitted!");

    cy.contains("Requested $95.00 for Electric bill split").should("be.visible");

    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.location("pathname").should("eq", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("displays errors when amount and description are not entered", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").focus().blur();
    cy.get("#transaction-create-amount-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a valid amount");

    cy.getBySel("transaction-create-description-input").focus().blur();
    cy.get("#transaction-create-description-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a note");

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("20");
    cy.get("#transaction-create-amount-input-helper-text").should("not.exist");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    cy.getBySel("transaction-create-description-input").type("Valid description");
    cy.get("#transaction-create-description-input-helper-text").should("not.exist");

    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
    cy.getBySel("transaction-create-submit-request").should("not.be.disabled");
  });

  it("searches for a user by attribute", () => {
    cy.getBySel("nav-top-new-transaction").click();

    cy.getBySel("user-list-search-input").type(ctx.contact!.firstName, { delay: 50 });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");

    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.username, { delay: 50 });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");

    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.email, { delay: 50 });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");

    cy.getBySel("user-list-search-input").clear().type(ctx.contact!.phoneNumber, { delay: 50 });
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).should("be.visible");
  });

  it("submits a transaction payment and verifies the deposit for the receiver", () => {
    const paymentAmount = "50";
    const paymentNote = `Freelance work ${Date.now()}`;

    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    cy.getBySel("transaction-create-amount-input").type(paymentAmount);
    cy.getBySel("transaction-create-description-input").type(paymentNote);
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction");

    cy.getBySel("alert-bar-success")
      .should("be.visible")
      .and("contain", "Transaction Submitted!");

    cy.switchUser(ctx.contact!.username);
    cy.getBySel("nav-personal-tab").click();
    cy.getBySelLike("transaction-item").first().should("contain", paymentNote);
  });

  it("submits a transaction payment and that user's balance is updated", () => {
    let initialBalanceText: string;

    cy.getBySel("sidenav-user-balance").then(($balance) => {
      initialBalanceText = $balance.text();
    });

    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.contact!.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("25");
    cy.getBySel("transaction-create-description-input").type("Coffee supplies");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-return-to-transactions").click();

    cy.reload();
    cy.wait("@getUserProfile");

    cy.getBySel("sidenav-user-balance").then(($balance) => {
      const updatedBalanceText = $balance.text();
      expect(updatedBalanceText).not.to.equal(initialBalanceText);
    });
  });
});

/// <reference types="cypress" />

describe("New Transaction", () => {
  const ctx: { [key: string]: any } = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/users/search*").as("usersSearch");

    cy.database("filter", "users").then((users: any) => {
      ctx.user = users[0];
      ctx.contact = users[1];

      return cy.loginByXstate(ctx.user.username);
    });
  });

  it("navigates to the new transaction form, selects a user and submits a transaction payment", () => {
    const paymentAmount = "35";
    const paymentDescription = "Dinner with friends";

    cy.getBySel("nav-top-new-transaction").click();
    cy.location("pathname").should("equal", "/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type(paymentAmount);
    cy.getBySel("transaction-create-description-input").type(paymentDescription);
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.getBySel("alert-bar").should("be.visible").and("contain", "Transaction Submitted!");
    cy.contains(`Paid $${paymentAmount}.00 for ${paymentDescription}`).should("be.visible");
    cy.contains(`${ctx.contact.firstName} ${ctx.contact.lastName}`).should("be.visible");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("equal", "/");
    cy.getBySel("nav-personal-tab").click();
    cy.getBySelLike("transaction-item").first().should("contain", paymentDescription);
  });

  it("navigates to the new transaction form, selects a user and submits a transaction request", () => {
    const requestAmount = "50";
    const requestDescription = "Concert ticket";

    cy.getBySel("nav-top-new-transaction").click();
    cy.location("pathname").should("equal", "/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type(requestAmount);
    cy.getBySel("transaction-create-description-input").type(requestDescription);
    cy.getBySel("transaction-create-submit-request").click();
    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.getBySel("alert-bar").should("be.visible").and("contain", "Transaction Submitted!");
    cy.contains(`Requested $${requestAmount}.00 for ${requestDescription}`).should("be.visible");
    cy.contains(`${ctx.contact.firstName} ${ctx.contact.lastName}`).should("be.visible");

    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.getBySel("user-list-search-input").should("be.visible");
    cy.location("pathname").should("equal", "/transaction/new");
  });

  it("displays error messages when form fields are empty or invalid", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("50").clear().blur();
    cy.get("#transaction-create-amount-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a valid amount");

    cy.getBySel("transaction-create-description-input").type("Note").clear().blur();
    cy.get("#transaction-create-description-input-helper-text")
      .should("be.visible")
      .and("contain", "Please enter a note");

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("25");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-description-input").type("Valid description");
    cy.getBySel("transaction-create-submit-payment").should("be.enabled");
    cy.getBySel("transaction-create-submit-request").should("be.enabled");
  });

  it("submits a transaction payment and verifies the deposit for the receiver", () => {
    const paymentAmount = "25";
    const paymentDescription = "Lunch refund";

    cy.database("find", "users", { id: ctx.contact.id }).then((contact: any) => {
      const initialReceiverBalance = contact.balance;

      cy.getBySel("nav-top-new-transaction").click();
      cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

      cy.getBySel("transaction-create-amount-input").type(paymentAmount);
      cy.getBySel("transaction-create-description-input").type(paymentDescription);
      cy.getBySel("transaction-create-submit-payment").click();
      cy.wait("@createTransaction").its("status").should("equal", 200);

      cy.database("find", "users", { id: ctx.contact.id }).then((updatedContact: any) => {
        expect(updatedContact.balance).to.equal(
          initialReceiverBalance + parseInt(paymentAmount, 10) * 100
        );
      });

      cy.switchUser(ctx.contact.username);
      cy.getBySel("nav-personal-tab").click();
      cy.getBySelLike("transaction-item").first().should("contain", paymentDescription);
    });
  });

  it("submits a transaction request and verifies the request for the receiver", () => {
    const requestAmount = "40";
    const requestDescription = "Groceries share";

    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type(requestAmount);
    cy.getBySel("transaction-create-description-input").type(requestDescription);
    cy.getBySel("transaction-create-submit-request").click();
    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.switchUser(ctx.contact.username);
    cy.getBySel("nav-personal-tab").click();
    cy.getBySelLike("transaction-item").first().should("contain", requestDescription);
  });

  it("searches for a user by attribute", () => {
    cy.getBySel("nav-top-new-transaction").click();

    cy.getBySel("user-list-search-input").type(ctx.contact.username, { delay: 100 });
    cy.wait("@usersSearch");
    cy.getBySelLike("user-list-item").should("have.length", 1);
    cy.getBySel(`user-list-item-${ctx.contact.id}`)
      .should("be.visible")
      .and("contain", ctx.contact.username);

    cy.getBySel("user-list-search-input").clear();
    cy.wait("@usersSearch");
    cy.getBySelLike("user-list-item").should("have.length.greaterThan", 1);
  });
});

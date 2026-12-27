/// <reference types="cypress" />

describe("New Transaction", () => {
  const ctx: Record<string, any> = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/users*").as("getUsers");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user) => {
      ctx.user = user;
    });

    cy.database("find", "users", { username: "Devon_Becker" }).then((contact) => {
      ctx.contact = contact;
    });

    cy.loginByXstate("Katharina_Bernier");
  });

  it("navigates to the new transaction page from the top navigation", () => {
    cy.getBySel("nav-top-new-transaction").click();
    cy.location("pathname").should("equal", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("searches and filters contacts by name", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.contact.firstName);
    cy.getBySel(`user-list-item-${ctx.contact.id}`).should("be.visible");
    cy.getBySelLike("user-list-item").should("have.length.at.most", 3);
  });

  it("submits a payment transaction", () => {
    cy.visit("/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Dinner with team");

    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.contains("Paid $35.00 for Dinner with team").should("be.visible");
  });

  it("submits a request transaction", () => {
    cy.visit("/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("80");
    cy.getBySel("transaction-create-description-input").type("Utility bill split");

    cy.getBySel("transaction-create-submit-request").click();

    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.contains("Requested $80.00 for Utility bill split").should("be.visible");
  });

  it("displays validation feedback and disables submission when fields are empty or touched", () => {
    cy.visit("/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

    // Submission buttons should be disabled initially
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Touch and blur amount field to trigger validation error
    cy.getBySel("transaction-create-amount-input").focus().blur();
    cy.contains("Please enter a valid amount").should("be.visible");

    // Touch and blur description field to trigger validation error
    cy.getBySel("transaction-create-description-input").focus().blur();
    cy.contains("Please enter a note").should("be.visible");

    // Submission buttons remain disabled
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");
  });

  it("allows creating another transaction after completing one", () => {
    cy.visit("/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("15");
    cy.getBySel("transaction-create-description-input").type("Coffee break");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-create-another-transaction").click();

    cy.location("pathname").should("equal", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("returns to main transactions feed after completing a transaction", () => {
    cy.visit("/transaction/new");

    cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("25");
    cy.getBySel("transaction-create-description-input").type("Movie tickets");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-return-to-transactions").click();

    cy.location("pathname").should("equal", "/");
  });
});

/// <reference types="cypress" />

describe("New Transaction", () => {
  let user: any;
  let contact: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "beyonce" }).then((u) => {
      user = u;
    });

    cy.database("find", "users", { username: "edsheeran" }).then((c) => {
      contact = c;
    });

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/users*").as("getUsers");

    cy.loginByXstate("beyonce");
    cy.visit("/transaction/new");
  });

  it("navigates to new transaction view and searches for a contact", () => {
    cy.getBySel("user-list-search-input").type(contact.firstName);
    cy.wait("@getUsers");
    cy.getBySelLike(`user-list-item-${contact.id}`).should("be.visible").click();
    cy.getBySel("transaction-create-amount-input").should("be.visible");
  });

  it("shows validation errors on step two when required fields are empty", () => {
    cy.getBySelLike(`user-list-item-${contact.id}`).click();
    cy.getBySel("transaction-create-amount-input").focus().blur();
    cy.getBySel("transaction-create-description-input").focus().blur();

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");
  });

  it("submits a payment transaction to a contact successfully", () => {
    cy.getBySelLike(`user-list-item-${contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Dinner last night");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");
    cy.contains("Paid $35.00 for Dinner last night").should("be.visible");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.url().should("eq", `${Cypress.config().baseUrl}/`);
  });

  it("submits a request transaction to a contact successfully", () => {
    cy.getBySelLike(`user-list-item-${contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("150");
    cy.getBySel("transaction-create-description-input").type("Concert tickets");
    cy.getBySel("transaction-create-submit-request").click();

    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.contains("Requested $150.00 for Concert tickets").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.url().should("include", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");
  });
});

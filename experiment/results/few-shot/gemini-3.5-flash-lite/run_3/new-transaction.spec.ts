/// <reference types="cypress" />

describe("New Transaction", () => {
  let user: any;
  let contact: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "beyonce_giselle" }).then((u) => {
      user = u;
    });
    cy.database("find", "users", { username: "janh" }).then((c) => {
      contact = c;
    });

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/users*").as("getUsers");

    cy.login("beyonce_giselle", "s3cret");
  });

  it("navigates to new transaction screen, searches for a user, selects them, and submits a payment", () => {
    // Navigate to New Transaction via sidebar
    cy.getBySel("nav-top-new-transaction").click();
    cy.location("pathname").should("equal", "/transaction/new");

    // Search for a contact
    cy.getBySel("user-list-search-input").type(contact.firstName);
    cy.wait("@getUsers");

    // Select the contact from user list
    cy.getBySel(`user-list-item-${contact.id}`).click();

    // Fill in amount and description
    cy.getBySel("transaction-create-amount-input").type("35.00");
    cy.getBySel("transaction-create-description-input").type("Dinner on Saturday");

    // Submit payment
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction");

    // Verify success confirmation view (Step Three)
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.contains(`Paid $35.00 for Dinner on Saturday`).should("be.visible");

    // Return to transactions feed and verify transaction appears
    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("equal", "/");
    cy.getBySelLike("transaction-item").should("contain", "Dinner on Saturday");
  });

  it("submits a money request to a selected contact", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(contact.firstName);
    cy.wait("@getUsers");

    cy.getBySel(`user-list-item-${contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("150.00");
    cy.getBySel("transaction-create-description-input").type("Concert tickets");

    cy.getBySel("transaction-create-submit-request").click();
    cy.wait("@createTransaction");

    cy.contains(`Requested $150.00 for Concert tickets`).should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");
  });

  it("validates required fields and disables payment/request buttons when form is empty or invalid", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(contact.firstName);
    cy.wait("@getUsers");

    cy.getBySel(`user-list-item-${contact.id}`).click();

    // Buttons should initially be disabled on Step Two before filling required fields
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Fill amount only
    cy.getBySel("transaction-create-amount-input").type("50.00");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    // Clear amount and fill description only
    cy.getBySel("transaction-create-amount-input").clear();
    cy.getBySel("transaction-create-description-input").type("Taxi fare");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
  });
});

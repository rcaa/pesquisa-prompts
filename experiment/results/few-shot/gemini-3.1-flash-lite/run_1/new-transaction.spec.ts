/// <reference types="cypress" />

describe("New Transaction", () => {
  const sender = {
    id: "g5qELP0s",
    firstName: "Edwina",
    lastName: "Orn",
    username: "edwina.orn",
  };
  const receiver = {
    id: "t45A_8t9",
    firstName: "Iva",
    lastName: "Herzog",
    username: "iva.herzog",
  };

  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate(sender.username);
    cy.visit("/transaction/new");
  });

  it("should search for a user and navigate through the transaction steps", () => {
    // Step 1: Search and Select Contact
    cy.getBySel("user-list-search-input").type(receiver.firstName);
    cy.getBySelLike("user-list-item").contains(receiver.firstName).click();

    // Step 2: Fill out transaction details
    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Dinner");
    
    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");

    cy.getBySel("transaction-create-submit-payment").click();

    // Step 3: Verify completion
    cy.wait("@createTransaction");
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.contains("Paid $50.00 for Dinner").should("be.visible");
  });

  it("should validate transaction form inputs", () => {
    cy.getBySel("user-list-search-input").type(receiver.firstName);
    cy.getBySelLike("user-list-item").contains(receiver.firstName).click();

    // Check initial disabled state
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Enter amount but no description
    cy.getBySel("transaction-create-amount-input").type("10");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    // Enter description
    cy.getBySel("transaction-create-description-input").type("Coffee");
    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
  });

  it("should allow requesting money from a contact", () => {
    cy.getBySel("user-list-search-input").type(receiver.firstName);
    cy.getBySelLike("user-list-item").contains(receiver.firstName).click();

    cy.getBySel("transaction-create-amount-input").type("25");
    cy.getBySel("transaction-create-description-input").type("Rent");

    cy.server();
    cy.route("POST", "/transactions").as("createRequest");

    cy.getBySel("transaction-create-submit-request").click();

    cy.wait("@createRequest");
    cy.contains("Requested $25.00 for Rent").should("be.visible");
  });

  it("should allow creating another transaction after completion", () => {
    // Complete one transaction
    cy.getBySel("user-list-search-input").type(receiver.firstName);
    cy.getBySelLike("user-list-item").contains(receiver.firstName).click();
    cy.getBySel("transaction-create-amount-input").type("10");
    cy.getBySel("transaction-create-description-input").type("Test");
    cy.getBySel("transaction-create-submit-payment").click();

    // Click "Create Another"
    cy.getBySel("new-transaction-create-another-transaction").click();

    // Verify we are back at step one
    cy.getBySel("user-list-search-input").should("be.visible");
  });
});

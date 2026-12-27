import { User } from "../../../src/models";

describe("New Transaction", () => {
  const { username, password } = { username: "johndoe", password: "password123" };

  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate(username, password);
    cy.visit("/transaction/new");
  });

  it("should search for a user, select them, and perform a payment transaction", () => {
    cy.database("find", "users", { username: "devin_huel" }).then((user: User) => {
      // Step 1: Search and Select
      cy.getBySel("user-list-search-input").type(user.firstName);
      cy.getBySel(`user-list-item-${user.id}`).click();

      // Step 2: Fill Payment Form
      cy.getBySel("transaction-create-amount-input").type("50");
      cy.getBySel("transaction-create-description-input").type("Dinner");
      cy.getBySel("transaction-create-submit-payment").click();

      // Step 3: Verify Success
      cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
      cy.contains("Paid $50.00 for Dinner").should("be.visible");
    });
  });

  it("should search for a user, select them, and perform a request transaction", () => {
    cy.database("find", "users", { username: "edna_schaden" }).then((user: User) => {
      // Step 1: Search and Select
      cy.getBySel("user-list-search-input").type(user.firstName);
      cy.getBySel(`user-list-item-${user.id}`).click();

      // Step 2: Fill Request Form
      cy.getBySel("transaction-create-amount-input").type("100");
      cy.getBySel("transaction-create-description-input").type("Rent");
      cy.getBySel("transaction-create-submit-request").click();

      // Step 3: Verify Success
      cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
      cy.contains("Requested $100.00 for Rent").should("be.visible");
    });
  });

  it("should validate form inputs and disable submit buttons when invalid", () => {
    cy.database("find", "users", { username: "devin_huel" }).then((user: User) => {
      cy.getBySel(`user-list-item-${user.id}`).click();

      // Check initial state
      cy.getBySel("transaction-create-submit-payment").should("be.disabled");
      cy.getBySel("transaction-create-submit-request").should("be.disabled");

      // Enter amount but no description
      cy.getBySel("transaction-create-amount-input").type("50");
      cy.getBySel("transaction-create-submit-payment").should("be.disabled");

      // Enter description
      cy.getBySel("transaction-create-description-input").type("Test");
      cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
      cy.getBySel("transaction-create-submit-request").should("not.be.disabled");
    });
  });

  it("should allow creating another transaction after completion", () => {
    cy.database("find", "users", { username: "devin_huel" }).then((user: User) => {
      cy.getBySel(`user-list-item-${user.id}`).click();
      cy.getBySel("transaction-create-amount-input").type("10");
      cy.getBySel("transaction-create-description-input").type("Coffee");
      cy.getBySel("transaction-create-submit-payment").click();

      // Click "Create Another"
      cy.getBySel("new-transaction-create-another-transaction").click();

      // Verify we are back at step one
      cy.getBySel("user-list-search-input").should("be.visible");
    });
  });
});

/// <reference types="cypress" />

// cypress/tests/ui/new-transaction.spec.ts
import { faker } from "@faker-js/faker";

describe("New Transaction Flow", () => {
  const apiUrl = Cypress.env("apiUrl");
  const defaultPassword = Cypress.env("defaultPassword");

  beforeEach(() => {
    // Seed the database before each test
    cy.task("db:seed");
  });

  /**
   * Helper to create a transaction via UI
   */
  const createTransactionViaUI = (
    transactionType: "payment" | "request",
    amount: number,
    description: string
  ) => {
    // Step 1 – Select a contact
    cy.getBySel("user-list-search-input").type("john");
    cy.getBySelLike("user-list-item-").should("be.visible");
    cy.getBySelLike("user-list-item-").first().click();

    // Step 2 – Fill payment/request form
    cy.getBySel("transaction-create-amount-input")
      .clear()
      .type(amount.toString());
    cy.getBySel("transaction-create-description-input")
      .clear()
      .type(description);

    // Submit
    const submitSelector =
      transactionType === "payment"
        ? "transaction-create-submit-payment"
        : "transaction-create-submit-request";
    cy.getBySel(submitSelector).click();
  };

  it("should allow a user to create a payment transaction", () => {
    cy.login("alice", defaultPassword);

    // Navigate to new transaction page
    cy.visit("/transaction/new");

    // Create a payment
    createTransactionViaUI("payment", 50, "Lunch");

    // Verify success snackbar
    cy.getBySel("snackbar-message")
      .should("contain.text", "Transaction Submitted!")
      .and("be.visible");

    // Verify transaction appears in list
    cy.visit("/");
    cy.getBySelLike("transaction-item")
      .should("contain.text", "Paid")
      .and("contain.text", "$50.00")
      .and("contain.text", "Lunch");
  });

  it("should allow a user to create a request transaction", () => {
    cy.login("bob", defaultPassword);

    cy.visit("/transaction/new");

    createTransactionViaUI("request", 75, "Dinner");

    cy.getBySel("snackbar-message")
      .should("contain.text", "Transaction Submitted!")
      .and("be.visible");

    cy.visit("/");
    cy.getBySelLike("transaction-item")
      .should("contain.text", "Requested")
      .and("contain.text", "$75.00")
      .and("contain.text", "Dinner");
  });

  it("should validate form fields before submission", () => {
    cy.login("alice", defaultPassword);
    cy.visit("/transaction/new");

    // Attempt to submit with empty fields
    cy.getBySel("transaction-create-submit-payment").click();

    // Validation errors should appear
    cy.getBySel("transaction-create-amount-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Please enter a valid amount");
    cy.getBySel("transaction-create-description-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Please enter a note");

    // Fill only amount
    cy.getBySel("transaction-create-amount-input").type("20");
    cy.getBySel("transaction-create-submit-payment").click();
    cy.getBySel("transaction-create-description-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Please enter a note");

    // Fill description
    cy.getBySel("transaction-create-description-input").type("Coffee");
    cy.getBySel("transaction-create-submit-payment").click();

    // Should now proceed to step three
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
  });

  it("should update balances after a transaction", () => {
    cy.login("alice", defaultPassword);

    // Get initial balance
    cy.getBySel("balance-amount").invoke("text").then((initialText) => {
      const initialBalance = parseFloat(initialText.replace(/[^0-9.-]+/g, ""));

      // Create a payment of $30
      cy.visit("/transaction/new");
      createTransactionViaUI("payment", 30, "Book");

      // Return to transactions list
      cy.getBySel("new-transaction-return-to-transactions").click();

      // Verify balance decreased by $30
      cy.getBySel("balance-amount")
        .invoke("text")
        .should((newText) => {
          const newBalance = parseFloat(newText.replace(/[^0-9.-]+/g, ""));
          expect(newBalance).to.eq(initialBalance - 30);
        });
    });
  });

  it("should allow switching users and creating transactions for each", () => {
    cy.login("alice", defaultPassword);
    cy.visit("/transaction/new");

    // Create a payment for Alice
    createTransactionViaUI("payment", 10, "Snack");

    // Switch to Bob
    cy.switchUser("bob");

    // Create a request for Bob
    createTransactionViaUI("request", 20, "Movie");

    // Verify both transactions appear in Bob's list
    cy.visit("/");
    cy.getBySelLike("transaction-item")
      .should("contain.text", "Requested")
      .and("contain.text", "$20.00")
      .and("contain.text", "Movie");
  });
});

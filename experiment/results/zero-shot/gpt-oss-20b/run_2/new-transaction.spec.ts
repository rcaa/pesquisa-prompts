/// <reference types="cypress" />

// cypress/tests/ui/new-transaction.spec.ts
import { faker } from "faker";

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
    // Step 1 – Search and select a contact
    cy.getBySel("user-list-search-input").type("john");
    cy.getBySelLike("user-list-item-").should("be.visible");
    cy.getBySelLike("user-list-item-").first().click();

    // Step 2 – Fill payment/request form
    cy.getBySel("transaction-create-amount-input").type(amount.toString());
    cy.getBySel("transaction-create-description-input").type(description);

    // Submit
    const submitSelector =
      transactionType === "payment"
        ? "transaction-create-submit-payment"
        : "transaction-create-submit-request";
    cy.getBySel(submitSelector).click();

    // Step 3 – Verify success snackbar
    cy.getBySel("snackbar-message")
      .should("be.visible")
      .and("contain.text", "Transaction Submitted!");

    // Step 4 – Verify transaction appears in list
    cy.visit("/");
    cy.getBySel("transaction-item")
      .should("contain.text", description)
      .and("contain.text", formatAmount(amount));
  };

  /**
   * Utility to format amount for assertions
   */
  const formatAmount = (amount: number) => {
    // The app displays amounts as $X.XX
    return `$${(amount / 100).toFixed(2)}`;
  };

  it("should allow a user to create a payment transaction", () => {
    cy.login("alice", defaultPassword);

    createTransactionViaUI("payment", 5000, "Lunch payment");

    // Verify balances updated
    cy.getBySel("balance-amount").should("contain.text", "$50.00");
  });

  it("should allow a user to create a request transaction", () => {
    cy.login("bob", defaultPassword);

    createTransactionViaUI("request", 2500, "Dinner request");

    // Verify balances updated
    cy.getBySel("balance-amount").should("contain.text", "$25.00");
  });

  it("should show validation errors when required fields are missing", () => {
    cy.login("alice", defaultPassword);

    // Step 1 – Search and select a contact
    cy.getBySel("user-list-search-input").type("john");
    cy.getBySelLike("user-list-item-").first().click();

    // Step 2 – Leave amount empty
    cy.getBySel("transaction-create-description-input").type("Missing amount");

    // Submit payment
    cy.getBySel("transaction-create-submit-payment").click();

    // Expect validation error
    cy.getBySel("transaction-create-amount-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Please enter a valid amount");

    // Now fill amount but leave description empty
    cy.getBySel("transaction-create-amount-input").type("1000");
    cy.getBySel("transaction-create-description-input").clear();

    cy.getBySel("transaction-create-submit-payment").click();

    cy.getBySel("transaction-create-description-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Please enter a note");
  });

  it("should allow switching users and creating a transaction for the new user", () => {
    cy.login("alice", defaultPassword);

    // Create a transaction as Alice
    createTransactionViaUI("payment", 3000, "Alice payment");

    // Switch to Bob
    cy.switchUser("bob");

    // Create a transaction as Bob
    createTransactionViaUI("request", 1500, "Bob request");

    // Verify Bob's transaction list contains both transactions
    cy.visit("/");
    cy.getBySel("transaction-item")
      .should("contain.text", "Alice payment")
      .and("contain.text", "Bob request");
  });

  it("should allow pagination of transaction feed", () => {
    cy.login("alice", defaultPassword);

    // Create 12 transactions to trigger pagination (page size default 10)
    for (let i = 0; i < 12; i++) {
      createTransactionViaUI(
        "payment",
        1000 + i * 100,
        `Transaction ${i + 1}`
      );
    }

    // Verify first page shows 10 items
    cy.getBySel("transaction-item").should("have.length", 10);

    // Navigate to next page
    cy.getBySel("transaction-feed-next-page").click();

    // Verify second page shows remaining 2 items
    cy.getBySel("transaction-item").should("have.length", 2);
  });
});

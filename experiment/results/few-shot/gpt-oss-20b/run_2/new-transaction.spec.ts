/// <reference types="cypress" />

import { format } from "date-fns";

describe("New Transaction Flow", () => {
  const senderUsername = "alice";
  const receiverUsername = "bob";
  const defaultPassword = Cypress.env("defaultPassword");

  beforeEach(() => {
    // Reset and seed the database
    cy.task("db:seed");
    // Log in as the sender
    cy.login(senderUsername, defaultPassword);
    // Ensure we are on the new transaction page
    cy.visit("/transaction/new");
  });

  it("creates a payment transaction and verifies it appears in the list", () => {
    // Step 1 – Search for the receiver
    cy.getBySel("user-list-search-input").type(receiverUsername);
    cy.wait(500); // debounce delay in the component
    cy.getBySel(`user-list-item-${receiverUsername}`).should("be.visible");
    cy.getBySel(`user-list-item-${receiverUsername}`).click();

    // Step 2 – Fill the payment form
    const amount = "123.45";
    const description = "Lunch reimbursement";
    cy.getBySel("transaction-create-amount-input").type(amount);
    cy.getBySel("transaction-create-description-input").type(description);

    // Step 3 – Submit the payment
    cy.getBySel("transaction-create-submit-payment").click();

    // The createTransaction command sends the XState event; we wait for the
    // transaction to be persisted via the API by stubbing the POST /transactions
    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.wait("@createTransaction").its("status").should("eq", 200);

    // Step 4 – Verify the transaction appears in the list
    cy.visit("/transactions");
    cy.getBySel("transaction-list-item")
      .should("contain", description)
      .and("contain", amount)
      .and("contain", receiverUsername);
  });

  it("creates a request transaction and verifies it appears in the list", () => {
    // Search and select the receiver
    cy.getBySel("user-list-search-input").type(receiverUsername);
    cy.wait(500);
    cy.getBySel(`user-list-item-${receiverUsername}`).click();

    // Fill the request form
    const amount = "50";
    const description = "Dinner split";
    cy.getBySel("transaction-create-amount-input").type(amount);
    cy.getBySel("transaction-create-description-input").type(description);

    // Submit the request
    cy.getBySel("transaction-create-submit-request").click();

    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.wait("@createTransaction").its("status").should("eq", 200);

    // Verify the request appears in the list
    cy.visit("/transactions");
    cy.getBySel("transaction-list-item")
      .should("contain", description)
      .and("contain", amount)
      .and("contain", receiverUsername)
      .and("contain", "Requested");
  });

  it("shows validation errors when required fields are missing", () => {
    // Search and select the receiver
    cy.getBySel("user-list-search-input").type(receiverUsername);
    cy.wait(500);
    cy.getBySel(`user-list-item-${receiverUsername}`).click();

    // Leave amount empty and submit
    cy.getBySel("transaction-create-description-input").type("Test");
    cy.getBySel("transaction-create-submit-payment").click();

    // Validation error should appear
    cy.getBySel("transaction-create-amount-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("be.visible")
      .and("contain", "Please enter a valid amount");

    // Now leave description empty and submit
    cy.getBySel("transaction-create-amount-input").clear().type("10");
    cy.getBySel("transaction-create-description-input").clear();
    cy.getBySel("transaction-create-submit-payment").click();

    cy.getBySel("transaction-create-description-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("be.visible")
      .and("contain", "Please enter a note");
  });

  it("updates balances after a transaction", () => {
    // Capture initial balances
    cy.visit("/profile");
    cy.getBySel("balance-amount").invoke("text").then((initialBalanceText) => {
      const initialBalance = parseFloat(initialBalanceText.replace(/[^0-9.-]+/g, ""));

      // Create a payment transaction
      cy.getBySel("user-list-search-input").type(receiverUsername);
      cy.wait(500);
      cy.getBySel(`user-list-item-${receiverUsername}`).click();

      const amount = "20";
      const description = "Coffee";
      cy.getBySel("transaction-create-amount-input").type(amount);
      cy.getBySel("transaction-create-description-input").type(description);
      cy.getBySel("transaction-create-submit-payment").click();

      cy.server();
      cy.route("POST", "/transactions").as("createTransaction");
      cy.wait("@createTransaction").its("status").should("eq", 200);

      // Verify balance decreased by the amount
      cy.visit("/profile");
      cy.getBySel("balance-amount")
        .invoke("text")
        .should((newBalanceText) => {
          const newBalance = parseFloat(newBalanceText.replace(/[^0-9.-]+/g, ""));
          expect(newBalance).to.be.closeTo(initialBalance - parseFloat(amount), 0.01);
        });
    });
  });
});

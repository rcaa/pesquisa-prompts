/// <reference types="cypress" />

import { format } from "date-fns";

describe("New Transaction Flow", () => {
  const testUser = { username: "alice", password: "password" };
  const otherUser = { username: "bob", password: "password" };

  beforeEach(() => {
    // Reset and seed the database
    cy.task("db:seed");
    // Log in as the test user
    cy.login(testUser.username, testUser.password);
    // Ensure we are on the transactions page
    cy.visit("/transaction/new");
  });

  it("creates a payment transaction and verifies it appears in the list", () => {
    // Search for the other user
    cy.getBySel("user-list-search-input").type(otherUser.username);
    cy.wait(200); // debounce delay in the component

    // Select the user from the list
    cy.getBySel(`user-list-item-${otherUser.username}`).click();

    // Fill in the payment form
    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Lunch");

    // Submit as a payment
    cy.getBySel("transaction-create-submit-payment").click();

    // The createTransaction command sends the XState event; wait for the API call
    cy.wait("@loginUser"); // loginUser alias is reused for the transaction POST
    cy.wait("@createTransaction"); // alias defined in the command

    // Verify the transaction appears in the list
    cy.visit("/transactions");
    cy.getBySel("transaction-item")
      .should("contain", "Lunch")
      .and("contain", "$50.00")
      .and("contain", "Paid");
  });

  it("creates a request transaction and verifies it appears in the list", () => {
    // Search for the other user
    cy.getBySel("user-list-search-input").type(otherUser.username);
    cy.wait(200);

    // Select the user from the list
    cy.getBySel(`user-list-item-${otherUser.username}`).click();

    // Fill in the request form
    cy.getBySel("transaction-create-amount-input").type("30");
    cy.getBySel("transaction-create-description-input").type("Coffee");

    // Submit as a request
    cy.getBySel("transaction-create-submit-request").click();

    // Wait for the transaction to be created
    cy.wait("@createTransaction");

    // Verify the transaction appears in the list
    cy.visit("/transactions");
    cy.getBySel("transaction-item")
      .should("contain", "Coffee")
      .and("contain", "$30.00")
      .and("contain", "Requested");
  });

  it("shows validation errors when required fields are missing", () => {
    // Search and select the other user
    cy.getBySel("user-list-search-input").type(otherUser.username);
    cy.wait(200);
    cy.getBySel(`user-list-item-${otherUser.username}`).click();

    // Leave amount empty and submit
    cy.getBySel("transaction-create-description-input").type("Dinner");
    cy.getBySel("transaction-create-submit-payment").click();

    // Expect validation error for amount
    cy.getBySel("transaction-create-amount-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("be.visible")
      .and("contain", "Please enter a valid amount");

    // Clear description and submit
    cy.getBySel("transaction-create-description-input").clear();
    cy.getBySel("transaction-create-submit-payment").click();

    // Expect validation error for description
    cy.getBySel("transaction-create-description-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("be.visible")
      .and("contain", "Please enter a note");
  });

  it("updates balances after a transaction", () => {
    // Capture initial balances
    cy.visit("/profile");
    cy.getBySel("balance-amount").invoke("text").as("initialBalance");

    // Perform a payment of $20
    cy.getBySel("user-list-search-input").type(otherUser.username);
    cy.wait(200);
    cy.getBySel(`user-list-item-${otherUser.username}`).click();
    cy.getBySel("transaction-create-amount-input").type("20");
    cy.getBySel("transaction-create-description-input").type("Book");
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction");

    // Verify balance decreased by $20
    cy.getBySel("balance-amount")
      .invoke("text")
      .then((newBalance) => {
        cy.get("@initialBalance").then((initial) => {
          const initialVal = parseFloat(initial.replace(/[^0-9.-]+/g, ""));
          const newVal = parseFloat(newBalance.replace(/[^0-9.-]+/g, ""));
          expect(newVal).to.eq(initialVal - 20);
        });
      });
  });
});

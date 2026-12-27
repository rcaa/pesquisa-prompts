/// <reference types="cypress" />

import { TransactionRequestStatus } from "../../src/models";

describe("Transaction View", () => {
  const user1 = "user1";
  const user2 = "user2";
  const defaultPassword = Cypress.env("defaultPassword");

  beforeEach(() => {
    // Reset the database to a known state
    cy.task("db:seed");
    // Ensure we start from a clean UI
    cy.visit("/");
  });

  /**
   * Helper to create a transaction via the UI service
   */
  const createTransaction = (payload: any) => {
    cy.createTransaction(payload);
  };

  /**
   * Helper to visit a transaction detail page
   */
  const visitTransactionDetail = (transactionId: string) => {
    cy.visit(`/transactions/${transactionId}`);
  };

  context("Viewing a transaction", () => {
    it("shows the transaction details correctly", () => {
      cy.login(user1, defaultPassword);

      // Create a simple transfer transaction
      const payload = {
        transactionType: "TRANSFER",
        amount: 5000,
        description: "Payment for lunch",
        sender: { id: Cypress.env("user1Id") },
        receiver: { id: Cypress.env("user2Id") },
      };
      createTransaction(payload);

      // The transaction list should now contain the new item
      cy.getBySelLike("transaction-item")
        .should("contain", "Payment for lunch")
        .first()
        .as("transactionItem");

      // Grab the transaction id from the data-test attribute
      cy.get("@transactionItem")
        .invoke("attr", "data-test")
        .then((attr) => {
          const idMatch = attr?.match(/transaction-item-(\w+)/);
          const transactionId = idMatch ? idMatch[1] : null;
          expect(transactionId).to.exist;

          // Visit the detail page
          visitTransactionDetail(transactionId!);

          // Verify header
          cy.getBySel("transaction-detail-header")
            .should("be.visible")
            .and("contain", "Transaction Detail");

          // Verify description
          cy.getBySel(`transaction-item-${transactionId}`)
            .should("contain", "Payment for lunch");

          // Verify amount
          cy.getBySel(`transaction-item-${transactionId}`)
            .find("[data-test=transaction-amount]")
            .should("contain", "$50.00");

          // Verify like count starts at 0
          cy.getBySel(`transaction-like-count-${transactionId}`)
            .should("contain", "0");
        });
    });
  });

  context("Liking a transaction", () => {
    it("increments the like count when a user likes a transaction", () => {
      cy.login(user1, defaultPassword);

      // Create a transaction to be liked
      const payload = {
        transactionType: "TRANSFER",
        amount: 2000,
        description: "Coffee",
        sender: { id: Cypress.env("user1Id") },
        receiver: { id: Cypress.env("user2Id") },
      };
      createTransaction(payload);

      // Grab the transaction id
      cy.getBySelLike("transaction-item")
        .first()
        .invoke("attr", "data-test")
        .then((attr) => {
          const idMatch = attr?.match(/transaction-item-(\w+)/);
          const transactionId = idMatch ? idMatch[1] : null;
          expect(transactionId).to.exist;

          // Stub the like API
          cy.route("POST", `/likes/${transactionId}`).as("likeTransaction");

          // Visit detail page
          visitTransactionDetail(transactionId!);

          // Click the like button
          cy.getBySel(`transaction-like-button-${transactionId}`)
            .should("not.be.disabled")
            .click();

          // Wait for the like request
          cy.wait("@likeTransaction").its("status").should("equal", 200);

          // Verify the like count has incremented
          cy.getBySel(`transaction-like-count-${transactionId}`)
            .should("contain", "1");
        });
    });
  });

  context("Commenting on a transaction", () => {
    it("adds a comment and displays it in the list", () => {
      cy.login(user1, defaultPassword);

      // Create a transaction to comment on
      const payload = {
        transactionType: "TRANSFER",
        amount: 3000,
        description: "Book purchase",
        sender: { id: Cypress.env("user1Id") },
        receiver: { id: Cypress.env("user2Id") },
      };
      createTransaction(payload);

      // Grab the transaction id
      cy.getBySelLike("transaction-item")
        .first()
        .invoke("attr", "data-test")
        .then((attr) => {
          const idMatch = attr?.match(/transaction-item-(\w+)/);
          const transactionId = idMatch ? idMatch[1] : null;
          expect(transactionId).to.exist;

          // Stub the comment API
          cy.route("POST", `/

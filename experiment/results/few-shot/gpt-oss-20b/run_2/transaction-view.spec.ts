/// <reference types="cypress" />

import { Transaction } from "../../src/models";

describe("Transaction View", () => {
  const defaultPassword = Cypress.env("defaultPassword") || "password";

  // Helper to fetch a user by username
  const getUserByUsername = (username: string) =>
    cy.database("find", "users", { username });

  // Helper to fetch a transaction by description
  const getTransactionByDescription = (description: string) =>
    cy.database("find", "transactions", { description });

  beforeEach(() => {
    // Reset the database and seed fresh data
    cy.task("db:seed");
    cy.server();

    // Login as the default user
    cy.login("user1", defaultPassword);

    // Stub network calls that will be used in the tests
    cy.route("POST", "/likes/*").as("likeTransaction");
    cy.route("POST", "/comments/*").as("commentTransaction");
    cy.route("PATCH", "/transactions/*").as("updateTransaction");
  });

  it("shows transaction details correctly", () => {
    // Get the two users that will be involved in the transaction
    let senderId: string, receiverId: string;
    getUserByUsername("user1").then((user) => (senderId = user.id));
    getUserByUsername("user2").then((user) => (receiverId = user.id));

    // Create a transfer transaction via the UI service
    cy.createTransaction({
      transactionType: "TRANSFER",
      amount: 50,
      description: "Transfer to user2",
      sender: { id: senderId },
      receiver: { id: receiverId },
    });

    // Retrieve the newly created transaction
    getTransactionByDescription("Transfer to user2").then(
      (transaction: Transaction) => {
        // Visit the transaction detail page
        cy.visit(`/transactions/${transaction.id}`);

        // Verify the header
        cy.getBySel("transaction-detail-header")
          .should("be.visible")
          .and("contain", "Transaction Detail");

        // Verify the transaction title
        cy.getBySel(`transaction-item-${transaction.id}`)
          .should("be.visible")
          .within(() => {
            cy.get("h6")
              .should("contain", transaction.description)
              .and("contain", transaction.amount.toString());
          });

        // Verify the like count is initially zero
        cy.getBySel(`transaction-like-count-${transaction.id}`)
          .should("contain", "0");
      }
    );
  });

  it("allows a user to like a transaction", () => {
    // Get users
    let senderId: string, receiverId: string;
    getUserByUsername("user1").then((user) => (senderId = user.id));
    getUserByUsername("user2").then((user) => (receiverId = user.id));

    // Create a transaction
    cy.createTransaction({
      transactionType: "TRANSFER",
      amount: 30,
      description: "Like test transaction",
      sender: { id: senderId },
      receiver: { id: receiverId },
    });

    // Get the transaction
    getTransactionByDescription("Like test transaction").then(
      (transaction: Transaction) => {
        cy.visit(`/transactions/${transaction.id}`);

        // Like the transaction
        cy.getBySel(`transaction-like-button-${transaction.id}`).click();

        // Wait for the like API call
        cy.wait("@likeTransaction").its("status").should("equal", 200);

        // Verify the like count increments
        cy.getBySel(`transaction-like-count-${transaction.id}`)
          .should("contain", "1");

        // Verify the like button is disabled for the current user
        cy.getBySel(`transaction-like-button-${transaction.id}`).should(
          "be.disabled"
        );
      }
    );
  });

  it("allows a user to comment on a transaction", () => {
    // Get users
    let senderId: string, receiverId: string;
    getUserByUsername("user1").then((user) => (senderId = user.id));
    getUserByUsername("user2").then((user) => (receiverId = user.id));

    // Create a transaction
    cy.createTransaction({
      transactionType: "TRANSFER",
      amount: 20,
      description: "Comment test transaction",
      sender: { id: senderId },
      receiver: { id: receiverId },
    });

    // Get the transaction
    getTransactionByDescription("Comment test transaction").then(
      (transaction: Transaction) => {
        cy.visit(`/transactions/${transaction.id}`);

        // Type a comment
        const commentText = "This is a test comment";
        cy.getBySel(`transaction-comment-input-${transaction.id}`)
          .type(commentText)
          .should("have.value", commentText);

        // Submit the comment
        cy.getBySel(`transaction-comment-input-${transaction.id}`)
          .parents("form")
          .submit();

        // Wait for the comment API call
        cy.wait("@commentTransaction").its("status").should("equal", 200);

        // Verify the comment appears in the list
        cy.getBySelLike(`comment-list-item-`).should("contain", commentText);
      }
    );
  });

  it("allows the receiver to accept or reject a payment request", () => {
    // Get users
    let senderId: string, receiverId: string;
    getUserByUsername("user2").then((user) => (senderId = user.id));
    getUserByUsername("user1").then((user) => (receiverId = user.id));

    // Create a payment request transaction
    cy.createTransaction({
      transactionType: "REQUEST",
      amount: 75,
      description: "Payment request",
      sender: { id: senderId },
      receiver: { id: receiverId },
    });

    // Get the transaction
    getTransactionByDescription("Payment request").then(
      (transaction: Transaction) => {
        cy.visit(`/transactions/${transaction.id}`);

        // Verify that accept/reject buttons are visible
        cy.getBySel(`transaction-accept-request-${transaction.id}`).should(
          "be.visible"
        );
        cy.getBySel(`transaction-reject-request-${transaction.id}`).should(
          "be.visible"
        );

        // Accept the request
        cy.getBySel(`transaction-accept-request-${transaction.id}`).click();

        // Wait for the update API call
        cy.wait("@updateTransaction").its("status").should("equal", 204);

        // Verify that the request buttons are no longer visible
        cy.getBySel(`transaction-accept-request-${transaction.id}`).should(
          "not.exist"
        );
        cy.getBySel(`transaction-reject-request-${transaction.id}`).should(
          "not.exist"
        );

        // Verify that the transaction status has changed to accepted
        cy.getBySel(`transaction-item-${transaction.id}`)
          .should("contain", "Accepted");
      }
    );
  });
});

/// <reference types="cypress" />

import { TransactionRequestStatus } from "../../src/models";

describe("Transaction View", () => {
  const userA = { username: "alice", password: "password" };
  const userB = { username: "bob", password: "password" };

  // Helper to create a transaction via the UI service
  const createTransaction = (payload: any) => {
    cy.createTransaction(payload);
  };

  beforeEach(() => {
    // Reset the database to a known state
    cy.task("db:seed");

    // Login as Alice before each test
    cy.login(userA.username, userA.password);
  });

  context("Viewing a transaction", () => {
    let transactionId: string;

    beforeEach(() => {
      // Create a simple transfer transaction from Alice to Bob
      createTransaction({
        transactionType: "TRANSFER",
        sender: { id: "alice" },
        receiver: { id: "bob" },
        amount: 5000, // $50.00
        description: "Lunch payment",
      });

      // Grab the transaction id from the list
      cy.getBySelLike("transaction-item")
        .contains("Lunch payment")
        .invoke("attr", "data-test")
        .then((attr) => {
          // data-test is like transaction-item-<id>
          transactionId = attr?.split("-").pop() as string;
        });
    });

    it("shows the transaction details correctly", () => {
      cy.visit(`/transactions/${transactionId}`);

      // Header
      cy.getBySel("transaction-detail-header")
        .should("be.visible")
        .and("contain", "Transaction Detail");

      // Description
      cy.getBySel(`transaction-item-${transactionId}`)
        .find("p")
        .should("contain", "Lunch payment");

      // Amount
      cy.getBySel(`transaction-item-${transactionId}`)
        .find("[data-test=transaction-amount]")
        .should("contain", "$50.00");

      // Like count starts at 0
      cy.getBySel(`transaction-like-count-${transactionId}`)
        .should("contain", "0");
    });
  });

  context("Liking a transaction", () => {
    let transactionId: string;

    beforeEach(() => {
      // Create a transaction to like
      createTransaction({
        transactionType: "TRANSFER",
        sender: { id: "alice" },
        receiver: { id: "bob" },
        amount: 2000,
        description: "Coffee",
      });

      cy.getBySelLike("transaction-item")
        .contains("Coffee")
        .invoke("attr", "data-test")
        .then((attr) => {
          transactionId = attr?.split("-").pop() as string;
        });

      // Stub the like API
      cy.route("POST", `/likes/${transactionId}`).as("likeTransaction");
    });

    it("increments the like count when liked", () => {
      cy.visit(`/transactions/${transactionId}`);

      // Like button should be enabled
      cy.getBySel(`transaction-like-button-${transactionId}`)
        .should("be.enabled")
        .click();

      cy.wait("@likeTransaction").its("status").should("eq", 200);

      // Like count should now be 1
      cy.getBySel(`transaction-like-count-${transactionId}`)
        .should("contain", "1");

      // Button should be disabled after liking
      cy.getBySel(`transaction-like-button-${transactionId}`)
        .should("be.disabled");
    });
  });

  context("Commenting on a transaction", () => {
    let transactionId: string;

    beforeEach(() => {
      // Create a transaction to comment on
      createTransaction({
        transactionType: "TRANSFER",
        sender: { id: "alice" },
        receiver: { id: "bob" },
        amount: 1500,
        description: "Book",
      });

      cy.getBySelLike("transaction-item")
        .contains("Book")
        .invoke("attr", "data-test")
        .then((attr) => {
          transactionId = attr?.split("-").pop() as string;
        });

      // Stub the comment API
      cy.route("POST", `/comments/${transactionId}`).as("commentTransaction");
    });

    it("adds a comment and displays it", () => {
      cy.visit(`/transactions/${transactionId}`);

      const commentText = "Thanks for the book!";

      cy.getBySel(`transaction-comment-input-${transactionId}`)
        .type(commentText)
        .should("have.value", commentText);

      cy.getBySel(`transaction-comment-input-${transactionId}`)
        .closest("form")
        .submit();

      cy.wait("@commentTransaction").its("status").should("eq", 200);

      // The comment should appear in the list
      cy.getBySelLike("comment-list-item")
        .should("contain", commentText

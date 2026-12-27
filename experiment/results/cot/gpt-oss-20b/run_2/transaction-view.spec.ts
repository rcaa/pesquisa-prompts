/// <reference types="cypress" />

// cypress/tests/ui/transaction-view.spec.ts
import { TransactionRequestStatus } from "../../src/models";

describe("Transaction View – End‑to‑end", () => {
  const apiUrl = Cypress.env("apiUrl");
  let userA: any;
  let userB: any;
  let transactionId: string;
  let requestTransactionId: string;

  /**
   * Helper to create a transaction via the API.
   * Returns the created transaction object.
   */
  const createTransactionViaApi = (
    transactionType: "TRANSFER" | "REQUEST",
    amount: number,
    description: string,
    senderId: string,
    receiverId: string
  ) => {
    return cy
      .request({
        method: "POST",
        url: `${apiUrl}/transactions`,
        body: {
          transactionType,
          amount,
          description,
          senderId,
          receiverId,
        },
      })
      .then((res) => res.body.transaction);
  };

  beforeEach(() => {
    // Seed the database
    cy.task("db:seed");

    // Login as userA
    cy.login("userA", Cypress.env("defaultPassword"));

    // Grab the list of users to pick two distinct ones
    cy.request(`${apiUrl}/users`).then((res) => {
      const users = res.body.results;
      userA = users.find((u: any) => u.username === "userA");
      userB = users.find((u: any) => u.username === "userB");
    });

    // Create a normal transfer transaction (userA → userB)
    cy.wrap(null).then(() => {
      return createTransactionViaApi(
        "TRANSFER",
        1000,
        "Payment for lunch",
        userA.id,
        userB.id
      );
    }).then((tx) => {
      transactionId = tx.id;
    });

    // Create a request transaction (userB requests from userA)
    cy.wrap(null).then(() => {
      return createTransactionViaApi(
        "REQUEST",
        500,
        "Rent share",
        userB.id,
        userA.id
      );
    }).then((tx) => {
      requestTransactionId = tx.id;
    });
  });

  it("should display transaction details correctly", () => {
    cy.visit(`/transactions/${transactionId}`);

    // Header
    cy.getBySel("transaction-detail-header").should("contain", "Transaction Detail");

    // Transaction card
    cy.getBySel(`transaction-item-${transactionId}`).should("be.visible");

    // Amount
    cy.getBySel(`transaction-item-${transactionId}`)
      .find("[data-test='transaction-amount']")
      .should("contain", "$10.00"); // 1000 cents

    // Description
    cy.contains("Payment for lunch").should("be.visible");
  });

  it("should allow liking a transaction and update the like count", () => {
    cy.visit(`/transactions/${transactionId}`);

    // Initial like count
    cy.getBySel(`transaction-like-count-${transactionId}`).then(($cnt) => {
      const initial = parseInt($cnt.text(), 10);
      // Like the transaction
      cy.getBySel(`transaction-like-button-${transactionId}`).click();

      // Count should increment by 1
      cy.getBySel(`transaction-like-count-${transactionId}`).should(
        "contain",
        initial + 1
      );

      // Button should be disabled after liking
      cy.getBySel(`transaction-like-button-${transactionId}`).should(
        "be.disabled"
      );
    });
  });

  it("should allow adding a comment and display it in the list", () => {
    cy.visit(`/transactions/${transactionId}`);

    const commentText = "Nice transaction!";

    // Submit comment
    cy.getBySel(`transaction-comment-input-${transactionId}`)
      .type(commentText)
      .should("have.value", commentText);

    cy.getBySel(`transaction-comment-input-${transactionId}`)
      .closest("form")
      .submit();

    // The comment should appear in the list
    cy.getBySel(`comment-list-item-`).should("contain", commentText);
  });

  it("should allow the receiver to accept a payment request", () => {
    // Switch to userA (the receiver)
    cy.switchUser("userA");

    cy.visit(`/transactions/${requestTransactionId}`);

    // Accept button should be visible
    cy.getBySel(`transaction-accept-request-${requestTransactionId}`).should(
      "be.visible"
    );

    // Click accept
    cy.getBySel(`transaction-accept-request-${requestTransactionId}`).click();

    // After acceptance, the request status should be updated
    cy.request(`${apiUrl}/transactions/${requestTransactionId}`).then(
      (res) => {
        expect(res.body.transaction.requestStatus).to.eq(
          TransactionRequestStatus.accepted
        );
      }
    );

    // Buttons should disappear
    cy.getBySel(`transaction-accept-request-${requestTransactionId}`).should(
      "not.exist"
    );
    cy.getBySel(`transaction-reject-request-${requestTransactionId}`).should(
      "not.exist"
    );
  });

  it("should allow the receiver to reject a payment request", () => {
    // Switch to userA (the receiver)
    cy.switchUser("userA");

    cy.visit(`/transactions/${requestTransactionId}`);

    // Reject button should be visible
    cy.getBySel(`transaction-reject-request-${requestTransactionId}`).should(
      "be.visible"
    );

    // Click reject
    cy.getBySel(`transaction-reject-request-${requestTransactionId}`).click();

    // After rejection, the request status should be updated
    cy.request(`${apiUrl}/transactions/${requestTransactionId}`).then(
      (res) => {
        expect(res.body.transaction.requestStatus).to.eq(
          TransactionRequestStatus.rejected
        );
      }
    );

    // Buttons should disappear
    cy.getBySel(`transaction-accept-request-${requestTransactionId}`).should(
      "not.exist"
    );
    cy.getBySel(`transaction-reject-request-${requestTransactionId}`).should(
      "not.exist"
    );
  });
});

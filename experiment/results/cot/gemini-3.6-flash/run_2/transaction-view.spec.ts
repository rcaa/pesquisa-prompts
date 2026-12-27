import { User, Transaction } from "../../../src/models";

describe("Transaction View", () => {
  let authenticatedUser: User;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: User) => {
      authenticatedUser = user;
    });
  });

  it("renders transaction detail header and transaction container", () => {
    cy.database("find", "transactions", {}).then((transaction: Transaction) => {
      cy.loginByXstate(authenticatedUser.username);
      cy.visit(`/transaction/${transaction.id}`);

      cy.getBySel("transaction-detail-header")
        .should("be.visible")
        .and("contain", "Transaction Detail");
      cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");
    });
  });

  it("allows a user to like a transaction and updates the count", () => {
    cy.database("find", "transactions", {}).then((transaction: Transaction) => {
      cy.loginByXstate(authenticatedUser.username);
      cy.visit(`/transaction/${transaction.id}`);

      cy.getBySel(`transaction-like-count-${transaction.id}`)
        .invoke("text")
        .then((initialText) => {
          const initialLikeCount = parseInt(initialText.trim(), 10) || 0;

          cy.getBySel(`transaction-like-button-${transaction.id}`)
            .should("not.be.disabled")
            .click();

          cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
          cy.getBySel(`transaction-like-count-${transaction.id}`).should(
            "contain",
            (initialLikeCount + 1).toString()
          );
        });
    });
  });

  it("allows a user to comment on a transaction", () => {
    cy.database("find", "transactions", {}).then((transaction: Transaction) => {
      cy.loginByXstate(authenticatedUser.username);
      cy.visit(`/transaction/${transaction.id}`);

      const commentContent = "Thank you for the payment!";
      cy.getBySel(`transaction-comment-input-${transaction.id}`).type(`${commentContent}{enter}`);

      cy.contains(commentContent).should("be.visible");
    });
  });

  it("allows a receiver to accept a payment request", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then(
      (transaction: Transaction) => {
        cy.database("find", "users", { id: transaction.receiverId }).then(
          (receiverUser: User) => {
            cy.loginByXstate(receiverUser.username);
            cy.visit(`/transaction/${transaction.id}`);

            cy.getBySel(`transaction-accept-request-${transaction.id}`)
              .should("be.visible")
              .click();

            cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.exist");
            cy.getBySel(`transaction-reject-request-${transaction.id}`).should("not.exist");
          }
        );
      }
    );
  });

  it("allows a receiver to reject a payment request", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then(
      (transaction: Transaction) => {
        cy.database("find", "users", { id: transaction.receiverId }).then(
          (receiverUser: User) => {
            cy.loginByXstate(receiverUser.username);
            cy.visit(`/transaction/${transaction.id}`);

            cy.getBySel(`transaction-reject-request-${transaction.id}`)
              .should("be.visible")
              .click();

            cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.exist");
            cy.getBySel(`transaction-reject-request-${transaction.id}`).should("not.exist");
          }
        );
      }
    );
  });
});

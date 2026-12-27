describe("Bank Accounts", () => {
  let currentUser: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users").then((user: any) => {
      currentUser = user;
      cy.loginByXstate(currentUser.username);
    });
  });

  it("renders the list of bank accounts for the logged-in user", () => {
    cy.visit("/bankaccounts");

    cy.location("pathname").should("equal", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item").should("have.length.at.least", 1);
    cy.getBySel("bankaccount-new").should("be.visible");
  });

  it("navigates to the new bank account form and creates a new bank account", () => {
    cy.server();
    cy.route("POST", "/bankAccounts").as("createBankAccount");

    cy.visit("/bankaccounts");
    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    cy.getBySel("bankaccount-form").should("be.visible");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.wait("@createBankAccount").its("status").should("equal", 200);

    cy.location("pathname").should("equal", "/bankaccounts");
    cy.getBySel("bankaccount-list").contains("First National Bank").should("be.visible");
  });

  it("displays validation errors for invalid input values in the bank account form", () => {
    cy.visit("/bankaccounts/new");
    cy.getBySel("bankaccount-form").should("be.visible");

    // Validate Bank Name length (< 5 characters)
    cy.getBySel("bankaccount-bankName-input").type("Bank").blur();
    cy.contains("Must contain at least 5 characters").should("be.visible");

    // Validate Routing Number length (!= 9 digits)
    cy.getBySel("bankaccount-routingNumber-input").type("1234567").blur();
    cy.contains("Must contain a valid routing number").should("be.visible");

    // Validate Account Number length (< 9 digits)
    cy.getBySel("bankaccount-accountNumber-input").type("12345").blur();
    cy.contains("Must contain at least 9 digits").should("be.visible");

    // Ensure save button remains disabled when fields are invalid
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Correct bank name and check field error clears
    cy.getBySel("bankaccount-bankName-input").clear().type("Valid Bank Name");
    cy.contains("Must contain at least 5 characters").should("not.exist");

    // Validate Account Number length (> 12 digits)
    cy.getBySel("bankaccount-accountNumber-input").clear().type("1234567890123").blur();
    cy.contains("Must contain no more than 12 digits").should("be.visible");

    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("allows a user to soft-delete an existing bank account", () => {
    cy.server();
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");

    cy.visit("/bankaccounts");
    cy.getBySelLike("bankaccount-list-item").first().as("firstBankAccount");

    cy.get("@firstBankAccount").within(() => {
      cy.getBySel("bankaccount-delete").click();
    });

    cy.wait("@deleteBankAccount").its("status").should("equal", 200);

    cy.get("@firstBankAccount").should("contain", "(Deleted)");
    cy.get("@firstBankAccount").find("[data-test=bankaccount-delete]").should("not.exist");
  });

  it("displays an empty list state when a user has no active bank accounts", () => {
    // Delete all bank accounts for current user
    cy.database("filter", "bankaccounts", { userId: currentUser.id }).then(
      (accounts: any[]) => {
        accounts.forEach((account) => {
          cy.request({
            method: "DELETE",
            url: `${Cypress.env("apiUrl")}/bankAccounts/${account.id}`,
            headers: {
              cookie: `connect.sid=${window.localStorage.getItem("connect.sid")}`,
            },
          });
        });
      }
    );

    cy.visit("/bankaccounts");
    cy.getBySel("empty-list-header").should("contain", "No Bank Accounts");
    cy.getBySel("bankaccount-list").should("not.exist");
  });
});
